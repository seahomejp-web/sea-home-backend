import nodemailer from 'nodemailer';
import { resolveSmtpConfig } from './smtp-config';

export type PropertyEmailAction = 'created' | 'updated' | 'deleted';

export interface PropertyEmailPayload {
  toEmail: string;
  userName?: string;
  action: PropertyEmailAction;
  propertyId?: string;
  propertyTitle: string;
  status?: string;
  listingPurpose?: string;
  propertyType?: string;
  currency?: string;
  rent?: number;
  billingPeriod?: string;
  countryCode?: string;
  region?: string;
  propertyLocation?: string;
  propertyAddress?: string;
  postalCode?: string;
  area?: number;
  areaUnit?: string;
  layout?: string;
  bedrooms?: number;
  bathrooms?: number;
  maxGuests?: number;
  availableFrom?: Date | string;
  nearestStation?: string;
  roadAccess?: string;
  furnished?: boolean;
  visaFriendly?: boolean;
  petFriendly?: boolean;
  noGuarantor?: boolean;
  description?: string;
  googleMapsUrl?: string;
  contactEmail?: string;
  contactPhone?: string;
  imageCount?: number;
}

const actionLabels: Record<PropertyEmailAction, { subject: string; badge: string; message: string }> = {
  created: {
    subject: 'Property Listing Published — SeaHomeNet',
    badge: 'PROPERTY PUBLISHED',
    message: 'Your new property listing has been published on SeaHomeNet and is now live under your account.',
  },
  updated: {
    subject: 'Property Listing Updated — SeaHomeNet',
    badge: 'PROPERTY UPDATED',
    message: 'Your property listing details or status have been updated successfully on SeaHomeNet.',
  },
  deleted: {
    subject: 'Property Listing Removed — SeaHomeNet',
    badge: 'PROPERTY DELETED',
    message: 'Your property listing has been removed from your active SeaHomeNet listings.',
  },
};

const row = (label: string, value?: string | number | null) => {
  if (value === undefined || value === null || value === '') return '';
  return `
    <tr>
      <td style="padding: 8px 12px; border-bottom: 1px solid #eceef2; font-size: 13px; color: #6b7280; width: 38%;">${label}</td>
      <td style="padding: 8px 12px; border-bottom: 1px solid #eceef2; font-size: 13px; color: #111827; font-weight: 500;">${value}</td>
    </tr>
  `;
};

export const buildPropertyEmailPayload = (
  toEmail: string,
  userName: string | undefined,
  action: PropertyEmailAction,
  apartment: any
): PropertyEmailPayload => ({
  toEmail,
  userName: userName || apartment?.agentName,
  action,
  propertyId: apartment?._id ? String(apartment._id) : undefined,
  propertyTitle: apartment?.title || 'Untitled Property',
  status: apartment?.status,
  listingPurpose: apartment?.listingPurpose,
  propertyType: apartment?.type,
  currency: apartment?.currency || 'JPY',
  rent: apartment?.rent,
  billingPeriod: apartment?.billingPeriod,
  countryCode: apartment?.countryCode,
  region: apartment?.region,
  propertyLocation: apartment?.location,
  propertyAddress: apartment?.propertyAddress,
  postalCode: apartment?.postalCode,
  area: apartment?.area,
  areaUnit: apartment?.areaUnit,
  layout: apartment?.layout,
  bedrooms: apartment?.bedrooms,
  bathrooms: apartment?.bathrooms,
  maxGuests: apartment?.maxGuests,
  availableFrom: apartment?.availableFrom,
  nearestStation: apartment?.nearestStation,
  roadAccess: apartment?.roadAccess,
  furnished: Boolean(apartment?.furnished),
  visaFriendly: Boolean(apartment?.visaFriendly),
  petFriendly: Boolean(apartment?.petFriendly),
  noGuarantor: Boolean(apartment?.noGuarantor),
  description: apartment?.description,
  googleMapsUrl: apartment?.googleMapsUrl,
  contactEmail: apartment?.contactEmail || toEmail,
  contactPhone: apartment?.contactPhone,
  imageCount: Array.isArray(apartment?.images) ? apartment.images.length : 0,
});

export const sendPropertyActionEmail = async (payload: PropertyEmailPayload): Promise<void> => {
  try {
    const smtp = resolveSmtpConfig(process.env);
    if (!smtp.user || !smtp.pass || !payload.toEmail) {
      return;
    }

    const transporter = nodemailer.createTransport({
      ...(smtp.service ? { service: smtp.service } : {}),
      ...(smtp.host ? { host: smtp.host } : { service: 'gmail' }),
      ...(smtp.port ? { port: smtp.port } : {}),
      ...(smtp.secure !== undefined ? { secure: smtp.secure } : {}),
      auth: {
        user: smtp.user,
        pass: smtp.pass,
      },
    });

    const meta = actionLabels[payload.action];
    const currencyPrefix = payload.currency === 'JPY' || !payload.currency ? '¥' : `${payload.currency} `;
    const priceDisplay =
      payload.rent !== undefined
        ? `${currencyPrefix}${Number(payload.rent).toLocaleString()}${
            payload.listingPurpose !== 'sale' && payload.billingPeriod ? ` / ${payload.billingPeriod}` : ''
          }`
        : undefined;

    const features = [
      payload.furnished ? 'Furnished' : null,
      payload.visaFriendly ? 'Visa Friendly' : null,
      payload.petFriendly ? 'Pet Friendly' : null,
      payload.noGuarantor ? 'No Guarantor' : null,
    ].filter(Boolean);

    const availableStr = payload.availableFrom
      ? new Date(payload.availableFrom).toISOString().slice(0, 10)
      : undefined;

    const html = `
      <div style="font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif; background: #f4f5f7; padding: 32px 16px;">
        <div style="max-width: 620px; margin: 0 auto; background: #ffffff; border: 1px solid #e5e7eb; border-radius: 16px; overflow: hidden;">
          <div style="background: #111827; color: #ffffff; padding: 24px 28px;">
            <div style="font-size: 11px; letter-spacing: 0.1em; opacity: 0.75; font-weight: 600;">${meta.badge}</div>
            <h2 style="margin: 6px 0 0; font-size: 20px; font-weight: 600;">SeaHomeNet Property Notification</h2>
          </div>
          <div style="padding: 28px;">
            <p style="margin: 0 0 14px; font-size: 14px; color: #111827;">Hi ${payload.userName || 'User'},</p>
            <p style="margin: 0 0 20px; font-size: 14px; color: #4b5563; line-height: 1.6;">${meta.message}</p>

            <div style="background: #f9fafb; border: 1px solid #eceef2; border-radius: 12px; overflow: hidden; margin-bottom: 18px;">
              <div style="padding: 14px 16px; border-bottom: 1px solid #eceef2; background: #ffffff;">
                <div style="font-size: 16px; font-weight: 700; color: #111827;">${payload.propertyTitle}</div>
                ${priceDisplay ? `<div style="font-size: 15px; font-weight: 600; color: #111827; margin-top: 4px;">${priceDisplay}</div>` : ''}
              </div>
              <table style="width: 100%; border-collapse: collapse;">
                <tbody>
                  ${row('Property ID', payload.propertyId)}
                  ${row('Status', payload.status ? payload.status.toUpperCase() : undefined)}
                  ${row('Listing Purpose', payload.listingPurpose ? payload.listingPurpose.replace('_', ' ').toUpperCase() : undefined)}
                  ${row('Property Type', payload.propertyType)}
                  ${row('Country', payload.countryCode)}
                  ${row('Region / State', payload.region)}
                  ${row('City / Location', payload.propertyLocation)}
                  ${row('Street Address', payload.propertyAddress)}
                  ${row('Postal / ZIP Code', payload.postalCode)}
                  ${row('Area', payload.area !== undefined ? `${payload.area} ${payload.areaUnit || 'sqm'}` : undefined)}
                  ${row('Layout', payload.layout)}
                  ${row('Bedrooms', payload.bedrooms)}
                  ${row('Bathrooms', payload.bathrooms)}
                  ${row('Max Guests', payload.maxGuests)}
                  ${row('Available From', availableStr)}
                  ${row('Nearest Station', payload.nearestStation)}
                  ${row('Road Access', payload.roadAccess)}
                  ${row('Features & Amenities', features.length > 0 ? features.join(', ') : 'None')}
                  ${row('Photos Uploaded', payload.imageCount !== undefined ? `${payload.imageCount} photo(s)` : undefined)}
                  ${row('Contact Email', payload.contactEmail)}
                  ${row('Contact Phone', payload.contactPhone)}
                </tbody>
              </table>
            </div>

            ${
              payload.description
                ? `<div style="margin-bottom: 16px;">
                    <div style="font-size: 12px; font-weight: 600; color: #6b7280; text-transform: uppercase; letter-spacing: 0.04em; margin-bottom: 6px;">Description</div>
                    <p style="margin: 0; font-size: 13.5px; color: #374151; line-height: 1.6;">${payload.description}</p>
                  </div>`
                : ''
            }

            ${
              payload.googleMapsUrl
                ? `<div style="margin-bottom: 16px;">
                    <a href="${payload.googleMapsUrl}" style="display: inline-block; padding: 10px 16px; background: #111827; color: #ffffff; text-decoration: none; border-radius: 8px; font-size: 13px; font-weight: 600;">View Location on Google Maps</a>
                  </div>`
                : ''
            }

            <p style="margin: 22px 0 0; font-size: 12px; color: #9ca3af;">
              This is an automated confirmation from SeaHomeNet for ${payload.toEmail}.
            </p>
          </div>
        </div>
      </div>
    `;

    await transporter.sendMail({
      from: `"SeaHomeNet" <${smtp.user}>`,
      to: payload.toEmail,
      subject: meta.subject,
      html,
    });
  } catch (err) {
    console.warn('⚠️ Property notification email could not be sent:', err);
  }
};
