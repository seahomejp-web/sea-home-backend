import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import User, { CompanyAgentPermissions } from '../models/user.model';
import AuthSession from '../models/auth-session.model';
import { logActivity } from '../utils/activityLogger';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const normalizePermissions = (raw: any): CompanyAgentPermissions => ({
  overview: raw?.overview !== undefined ? Boolean(raw.overview) : true,
  properties: Boolean(raw?.properties),
  appliedProperties: Boolean(raw?.appliedProperties),
  propertyRequests: Boolean(raw?.propertyRequests),
  visitRequests: Boolean(raw?.visitRequests),
  settings: Boolean(raw?.settings),
});

const normalizeLanguageSkills = (raw: any): Array<{ language: string; level: string }> => {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item) => item && String(item.language || '').trim())
    .map((item) => ({
      language: String(item.language).trim(),
      level: String(item.level || 'Conversational').trim(),
    }));
};

const sanitizeSubAgent = (doc: any) => ({
  _id: doc._id,
  name: doc.name,
  email: doc.email,
  phone: doc.phone || '',
  address: doc.address || '',
  country: doc.country || '',
  position: doc.position || 'Sub-Agent',
  bio: doc.bio || '',
  specializations: Array.isArray(doc.specializations) ? doc.specializations : [],
  languages: Array.isArray(doc.languages) ? doc.languages : [],
  languageSkills: normalizeLanguageSkills(doc.languageSkills),
  avatar: doc.avatar || null,
  role: doc.role,
  parentCompanyId: doc.parentCompanyId ? String(doc.parentCompanyId) : null,
  isActive: doc.isActive !== false,
  agentPermissions: normalizePermissions(doc.agentPermissions),
  createdAt: doc.createdAt,
  updatedAt: doc.updatedAt,
});

// GET /api/companies/agents — List all sub-agents owned by the logged-in main company
export const listCompanySubAgents = async (req: Request, res: Response) => {
  try {
    const companyId = (req.user as any)?.id || (req.user as any)?._id;
    if (!companyId) return res.status(401).json({ success: false, message: 'Unauthorized' });

    const agents = await User.find({
      role: 'company_agent',
      parentCompanyId: companyId,
      deletedAt: null,
    })
      .select('-password -otp -otpExpiry -resetToken -resetTokenExpiry')
      .sort({ createdAt: -1 })
      .lean();

    return res.json({
      success: true,
      data: agents.map(sanitizeSubAgent),
    });
  } catch (err: any) {
    console.error('❌ listCompanySubAgents error:', err);
    return res.status(500).json({ success: false, message: 'Failed to load company sub-agents' });
  }
};

// POST /api/companies/agents — Create a new sub-agent under the logged-in main company
export const createCompanySubAgent = async (req: Request, res: Response) => {
  try {
    const companyId = (req.user as any)?.id || (req.user as any)?._id;
    if (!companyId) return res.status(401).json({ success: false, message: 'Unauthorized' });

    const { name, email, password, phone, address, country, position, bio, specializations, languageSkills, agentPermissions } = req.body;

    const cleanName = String(name || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const rawPassword = String(password || '');

    if (!cleanName) {
      return res.status(400).json({ success: false, message: 'Sub-agent full name is required.' });
    }
    if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
      return res.status(400).json({ success: false, message: 'Please provide a valid email address.' });
    }
    if (!rawPassword || rawPassword.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters.' });
    }

    const existing = await User.findOne({ email: cleanEmail, deletedAt: null }).lean();
    if (existing) {
      return res.status(400).json({
        success: false,
        message: 'An account with this email already exists.',
      });
    }

    const hashedPassword = await bcrypt.hash(rawPassword, 10);
    const permissions = normalizePermissions(agentPermissions);
    const normalizedLangSkills = normalizeLanguageSkills(languageSkills);
    const normalizedSpecs = Array.isArray(specializations)
      ? specializations.map((s: any) => String(s || '').trim()).filter(Boolean)
      : [];

    const created = await User.create({
      name: cleanName,
      email: cleanEmail,
      password: hashedPassword,
      phone: String(phone || '').trim(),
      address: String(address || '').trim(),
      country: String(country || '').trim(),
      position: String(position || 'Sub-Agent').trim(),
      bio: String(bio || '').trim(),
      specializations: normalizedSpecs,
      languageSkills: normalizedLangSkills,
      languages: normalizedLangSkills.map((l) => l.language),
      avatar: null, // Uses default profile image on frontend
      role: 'company_agent',
      parentCompanyId: companyId,
      isActive: true,
      isVerified: true, // Activated immediately by company owner
      agentPermissions: permissions,
      tokenVersion: 0,
    });

    await logActivity({
      actorId: companyId,
      actorRole: 'company',
      actorName: (req.user as any)?.name || (req.user as any)?.email || 'Company',
      targetCompanyId: companyId,
      category: 'auth',
      action: 'created',
      title: 'Sub-Agent Created',
      description: `Created sub-agent "${cleanName}" (${cleanEmail}).`,
      referenceId: String(created._id).slice(-8).toUpperCase(),
    });

    return res.status(201).json({
      success: true,
      message: 'Sub-agent created successfully.',
      data: sanitizeSubAgent(created),
    });
  } catch (err: any) {
    if (err?.code === 11000) {
      return res.status(400).json({ success: false, message: 'An account with this email already exists.' });
    }
    console.error('❌ createCompanySubAgent error:', err);
    return res.status(500).json({ success: false, message: 'Failed to create sub-agent' });
  }
};

// PUT /api/companies/agents/:id — Update sub-agent details and/or permission toggles
export const updateCompanySubAgent = async (req: Request, res: Response) => {
  try {
    const companyId = String((req.user as any)?.id || (req.user as any)?._id || '');
    const { id } = req.params;

    const agent = await User.findOne({
      _id: id,
      role: 'company_agent',
      parentCompanyId: companyId,
      deletedAt: null,
    });

    if (!agent) {
      return res.status(404).json({ success: false, message: 'Sub-agent not found.' });
    }

    const { name, email, phone, address, country, position, bio, specializations, languageSkills, agentPermissions, isActive } = req.body;

    if (name !== undefined) {
      const cleanName = String(name).trim();
      if (!cleanName) return res.status(400).json({ success: false, message: 'Name cannot be empty.' });
      agent.name = cleanName;
    }

    if (email !== undefined) {
      const cleanEmail = String(email).trim().toLowerCase();
      if (!EMAIL_REGEX.test(cleanEmail)) {
        return res.status(400).json({ success: false, message: 'Please provide a valid email address.' });
      }
      if (cleanEmail !== agent.email) {
        const dup = await User.findOne({ email: cleanEmail, _id: { $ne: id }, deletedAt: null }).lean();
        if (dup) {
          return res.status(400).json({ success: false, message: 'Email is already in use by another account.' });
        }
        agent.email = cleanEmail;
      }
    }

    if (phone !== undefined) agent.phone = String(phone).trim();
    if (address !== undefined) agent.address = String(address).trim();
    if (country !== undefined) agent.country = String(country).trim();
    if (position !== undefined) agent.position = String(position).trim() || 'Sub-Agent';
    if (bio !== undefined) agent.bio = String(bio).trim();
    if (specializations !== undefined) {
      agent.specializations = Array.isArray(specializations)
        ? specializations.map((s: any) => String(s || '').trim()).filter(Boolean)
        : [];
    }
    if (languageSkills !== undefined) {
      const normalizedLangSkills = normalizeLanguageSkills(languageSkills);
      agent.languageSkills = normalizedLangSkills;
      agent.languages = normalizedLangSkills.map((l) => l.language);
    }
    if (agentPermissions !== undefined) {
      agent.agentPermissions = normalizePermissions(agentPermissions);
    }
    if (isActive !== undefined) {
      const nextActive = Boolean(isActive);
      const wasActive = agent.isActive !== false;
      agent.isActive = nextActive;
      if (wasActive && !nextActive) {
        agent.tokenVersion = Number(agent.tokenVersion || 0) + 1;
        await AuthSession.updateMany({ userId: agent._id, active: true }, { $set: { active: false } }).catch(() => {});
      }
    }

    await agent.save();

    return res.json({
      success: true,
      message: 'Sub-agent updated successfully.',
      data: sanitizeSubAgent(agent),
    });
  } catch (err: any) {
    console.error('❌ updateCompanySubAgent error:', err);
    return res.status(500).json({ success: false, message: 'Failed to update sub-agent' });
  }
};

// PATCH /api/companies/agents/:id/toggle-status — Enable / Disable sub-agent (instant session kick-out on disable)
export const toggleCompanySubAgentStatus = async (req: Request, res: Response) => {
  try {
    const companyId = String((req.user as any)?.id || (req.user as any)?._id || '');
    const { id } = req.params;

    const agent = await User.findOne({
      _id: id,
      role: 'company_agent',
      parentCompanyId: companyId,
      deletedAt: null,
    });

    if (!agent) {
      return res.status(404).json({ success: false, message: 'Sub-agent not found.' });
    }

    const nextActive = req.body?.isActive !== undefined ? Boolean(req.body.isActive) : !(agent.isActive !== false);
    agent.isActive = nextActive;
    if (!nextActive) {
      agent.tokenVersion = Number(agent.tokenVersion || 0) + 1;
      await AuthSession.updateMany({ userId: agent._id, active: true }, { $set: { active: false } }).catch(() => {});
    }

    await agent.save();

    return res.json({
      success: true,
      message: nextActive ? 'Sub-agent activated.' : 'Sub-agent disabled and logged out.',
      data: sanitizeSubAgent(agent),
    });
  } catch (err: any) {
    console.error('❌ toggleCompanySubAgentStatus error:', err);
    return res.status(500).json({ success: false, message: 'Failed to update sub-agent status' });
  }
};

// PUT /api/companies/agents/:id/reset-password — Company owner resets sub-agent password
export const resetCompanySubAgentPassword = async (req: Request, res: Response) => {
  try {
    const companyId = String((req.user as any)?.id || (req.user as any)?._id || '');
    const { id } = req.params;
    const newPassword = String(req.body?.password || '');

    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({ success: false, message: 'New password must be at least 6 characters.' });
    }

    const agent = await User.findOne({
      _id: id,
      role: 'company_agent',
      parentCompanyId: companyId,
      deletedAt: null,
    });

    if (!agent) {
      return res.status(404).json({ success: false, message: 'Sub-agent not found.' });
    }

    agent.password = await bcrypt.hash(newPassword, 10);
    agent.tokenVersion = Number(agent.tokenVersion || 0) + 1;
    await agent.save();
    await AuthSession.updateMany({ userId: agent._id, active: true }, { $set: { active: false } }).catch(() => {});

    return res.json({
      success: true,
      message: 'Sub-agent password updated successfully.',
    });
  } catch (err: any) {
    console.error('❌ resetCompanySubAgentPassword error:', err);
    return res.status(500).json({ success: false, message: 'Failed to reset sub-agent password' });
  }
};

// DELETE /api/companies/agents/:id — Soft-delete sub-agent and revoke all sessions
export const deleteCompanySubAgent = async (req: Request, res: Response) => {
  try {
    const companyId = String((req.user as any)?.id || (req.user as any)?._id || '');
    const { id } = req.params;

    const agent = await User.findOne({
      _id: id,
      role: 'company_agent',
      parentCompanyId: companyId,
      deletedAt: null,
    });

    if (!agent) {
      return res.status(404).json({ success: false, message: 'Sub-agent not found.' });
    }

    agent.isActive = false;
    agent.deletedAt = new Date();
    agent.tokenVersion = Number(agent.tokenVersion || 0) + 1;
    await agent.save();
    await AuthSession.updateMany({ userId: agent._id, active: true }, { $set: { active: false } }).catch(() => {});

    return res.json({
      success: true,
      message: 'Sub-agent removed successfully.',
    });
  } catch (err: any) {
    console.error('❌ deleteCompanySubAgent error:', err);
    return res.status(500).json({ success: false, message: 'Failed to delete sub-agent' });
  }
};
