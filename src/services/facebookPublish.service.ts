const CURRENCY_SYMBOLS: Record<string, string> = {
  JPY: '¥',
  USD: '$',
  EUR: '€',
  GBP: '£',
  LKR: 'LKR ',
  AUD: 'A$',
  CAD: 'C$',
  SGD: 'S$',
  INR: '₹',
  AED: 'AED ',
};

const COUNTRY_NAMES: Record<string, string> = {
  JP: 'Japan',
  LK: 'Sri Lanka',
  US: 'United States',
  GB: 'United Kingdom',
  AU: 'Australia',
  CA: 'Canada',
  SG: 'Singapore',
  IN: 'India',
  AE: 'UAE',
  DE: 'Germany',
  FR: 'France',
  MY: 'Malaysia',
  TH: 'Thailand',
  VN: 'Vietnam',
  PH: 'Philippines',
  ID: 'Indonesia',
  KR: 'South Korea',
  CN: 'China',
  NP: 'Nepal',
  BD: 'Bangladesh',
};

const formatMoney = (amount: any, currency = 'JPY'): string | null => {
  if (amount === undefined || amount === null || amount === '') return null;
  const num = Number(amount);
  if (Number.isNaN(num)) return null;
  const code = String(currency || 'JPY').toUpperCase();
  const prefix = CURRENCY_SYMBOLS[code] ?? `${code} `;
  return `${prefix}${num.toLocaleString('en-US')}`;
};

export const toFacebookCompatibleImageUrl = (rawUrl: string): string | null => {
  const url = String(rawUrl || '').trim();
  if (!url || !/^https:\/\//i.test(url)) return null;
  // Convert Cloudinary WebP / AVIF / HEIC to JPEG delivery URL without mutating original asset
  if (url.includes('res.cloudinary.com') && url.includes('/upload/')) {
    if (/\.(webp|avif|heic|heif)(\?.*)?$/i.test(url)) {
      return url
        .replace('/upload/', '/upload/f_jpg,q_auto/')
        .replace(/\.(webp|avif|heic|heif)(\?.*)?$/i, '.jpg$2');
    }
  }
  return url;
};

export const extractPropertyImageUrls = (apartment: any): string[] => {
  const rawList: any[] = Array.isArray(apartment?.images) ? apartment.images : [];
  const unique = new Set<string>();
  for (const item of rawList) {
    const candidate = typeof item === 'string' ? item : item?.url || item?.secure_url || '';
    const compat = toFacebookCompatibleImageUrl(candidate);
    if (compat) unique.add(compat);
  }
  return Array.from(unique).slice(0, 10);
};

export const buildPropertyFacebookCaption = (apartment: any, publicPropertyUrl: string): string => {
  const lines: string[] = [];
  const purpose = String(apartment?.listingPurpose || 'rent').toLowerCase();
  const purposeBadge = purpose === 'sale' ? 'FOR SALE' : 'FOR RENT';
  const currency = String(apartment?.currency || 'JPY').toUpperCase();
  const countryCode = String(apartment?.countryCode || '').toUpperCase();
  const countryName = COUNTRY_NAMES[countryCode] || countryCode || '';

  // 1. Title
  lines.push(`✨ ${apartment?.title || 'Verified Property'} [${purposeBadge}]`);
  lines.push('');

  // 2. Location
  const locationParts = Array.from(
    new Set(
      [
        apartment?.propertyAddress,
        apartment?.location,
        apartment?.region,
        apartment?.postalCode,
        countryName,
      ]
        .map((v) => String(v || '').trim())
        .filter(Boolean)
    )
  );
  if (locationParts.length > 0) {
    lines.push(`📍 Location: ${locationParts.join(', ')}`);
  }

  // 3. Pricing
  const rentText = formatMoney(apartment?.rent, currency);
  if (rentText) {
    const periodLabel =
      purpose === 'sale'
        ? 'Sale Price'
        : `Rent (${apartment?.billingPeriod || 'monthly'})`;
    lines.push(`💵 ${periodLabel}: ${rentText}`);
  }
  const extraFees: string[] = [];
  const depositText = formatMoney(apartment?.deposit, currency);
  if (depositText) extraFees.push(`Deposit: ${depositText}`);
  const keyMoneyText = formatMoney(apartment?.keyMoney, currency);
  if (keyMoneyText) extraFees.push(`Key Money: ${keyMoneyText}`);
  const maintText = formatMoney(apartment?.maintenanceFee, currency);
  if (maintText) extraFees.push(`Maintenance: ${maintText}`);
  if (extraFees.length > 0) {
    lines.push(`💳 Fees: ${extraFees.join(' | ')}`);
  }

  if (Array.isArray(apartment?.rentItems) && apartment.rentItems.length > 0) {
    const items = apartment.rentItems
      .filter((i: any) => i?.name && i?.amount !== undefined && i?.amount !== '')
      .map((i: any) => `${i.name}: ${formatMoney(i.amount, currency)}`)
      .filter(Boolean);
    if (items.length > 0) lines.push(`📋 Monthly Breakdown: ${items.join(', ')}`);
  }

  if (Array.isArray(apartment?.initialCostItems) && apartment.initialCostItems.length > 0) {
    const items = apartment.initialCostItems
      .filter((i: any) => i?.name && i?.amount !== undefined && i?.amount !== '')
      .map((i: any) => `${i.name}: ${formatMoney(i.amount, currency)}`)
      .filter(Boolean);
    if (items.length > 0) lines.push(`🧾 Initial Costs: ${items.join(', ')}`);
  }

  // 4. Specifications
  const specs: string[] = [];
  if (apartment?.type) specs.push(`Type: ${apartment.type}`);
  if (apartment?.layout) specs.push(`Layout: ${apartment.layout}`);
  if (apartment?.bedrooms !== undefined && apartment?.bedrooms !== null) {
    specs.push(`Bedrooms: ${apartment.bedrooms}`);
  }
  if (apartment?.bathrooms !== undefined && apartment?.bathrooms !== null) {
    specs.push(`Bathrooms: ${apartment.bathrooms}`);
  }
  if (apartment?.area !== undefined && apartment?.area !== null && Number(apartment.area) > 0) {
    specs.push(`Area: ${apartment.area} ${apartment.areaUnit || 'sqm'}`);
  }
  if (specs.length > 0) {
    lines.push(`🏠 Specs: ${specs.join(' · ')}`);
  }

  // Multi-unit rooms if available
  if (Array.isArray(apartment?.units) && apartment.units.length > 0) {
    const activeUnits = apartment.units.filter((u: any) => !u.status || u.status === 'active');
    if (activeUnits.length > 0) {
      const unitStr = activeUnits
        .slice(0, 6)
        .map((u: any) => `Room ${u.unitNumber}${u.layout ? ` (${u.layout})` : ''}`)
        .join(', ');
      lines.push(`🚪 Available Units (${activeUnits.length}): ${unitStr}`);
    }
  }

  // 5. Transportation
  const transitParts: string[] = [];
  if (apartment?.nearestStation) {
    transitParts.push(String(apartment.nearestStation).trim());
  }
  if (Array.isArray(apartment?.nearbyStations) && apartment.nearbyStations.length > 0) {
    apartment.nearbyStations.slice(0, 3).forEach((s: any) => {
      if (s?.name) {
        const detail = [
          s.name,
          s.line ? `(${s.line})` : '',
          s.walkingMinutes ? `${s.walkingMinutes} min walk` : '',
        ]
          .filter(Boolean)
          .join(' ');
        if (!transitParts.includes(detail)) transitParts.push(detail);
      }
    });
  }
  if (transitParts.length > 0) {
    lines.push(`🚆 Access: ${transitParts.join(' | ')}`);
  }
  if (apartment?.roadAccess) {
    lines.push(`🛣️ Road Access: ${String(apartment.roadAccess).trim()}`);
  }

  // 6. Amenities & Features
  const features: string[] = [];
  if (apartment?.furnished === true) features.push('Furnished');
  if (apartment?.petFriendly === true) features.push('Pet Friendly');
  if (apartment?.visaFriendly === true) features.push('Visa Friendly');
  if (apartment?.noGuarantor === true) features.push('No Guarantor');
  if (Array.isArray(apartment?.amenities)) {
    apartment.amenities.forEach((a: any) => {
      const clean = String(a || '').trim();
      if (clean && !features.some((f) => f.toLowerCase() === clean.toLowerCase())) {
        features.push(clean);
      }
    });
  }
  if (features.length > 0) {
    lines.push(`✅ Features: ${features.slice(0, 12).join(' · ')}`);
  }

  // 7. Eligibility & Availability
  if (Array.isArray(apartment?.visaType) && apartment.visaType.length > 0) {
    const visas = apartment.visaType.map((v: any) => String(v || '').trim()).filter(Boolean);
    if (visas.length > 0) {
      lines.push(`🛂 Accepted Visa: ${visas.join(', ')}`);
    }
  }
  if (apartment?.availableFrom) {
    const dt = new Date(apartment.availableFrom);
    if (!Number.isNaN(dt.getTime())) {
      lines.push(`📅 Available From: ${dt.toISOString().slice(0, 10)}`);
    }
  }

  // 8. Description
  const desc = String(apartment?.description || '').trim();
  if (desc && desc !== String(apartment?.title || '').trim()) {
    lines.push('');
    lines.push(`📝 ${desc.length > 360 ? `${desc.slice(0, 357)}...` : desc}`);
  }

  // 9. Public Contact & Direct Link
  const populatedCompanyName =
    typeof apartment?.company === 'object' && apartment?.company?.name
      ? String(apartment.company.name).trim()
      : '';
  const companyLabel =
    populatedCompanyName ||
    apartment?.propertyOwnerCompany ||
    apartment?.agentName ||
    'SeaHomeNet Partner';
  lines.push('');
  lines.push(`🏢 Listed by: ${companyLabel}`);
  if (apartment?.contactPhone) lines.push(`📞 Contact: ${apartment.contactPhone}`);
  if (apartment?.contactEmail) lines.push(`✉️ Email: ${apartment.contactEmail}`);
  lines.push('');
  lines.push(`🔗 View Full Details & Apply Online: ${publicPropertyUrl}`);

  // 10. Hashtags
  const tags = ['#SeaHomeNet', '#RealEstate', purpose === 'sale' ? '#PropertyForSale' : '#PropertyForRent'];
  if (countryName) tags.push(`#${countryName.replace(/\s+/g, '')}`);
  if (apartment?.type) tags.push(`#${String(apartment.type).replace(/[^a-zA-Z0-9]/g, '')}`);
  lines.push('');
  lines.push(tags.join(' '));

  return lines.join('\n');
};

export interface FacebookPublishResult {
  postId: string;
  postUrl: string;
  caption: string;
  imageUrls: string[];
}

export const publishPropertyToFacebookPage = async (
  apartment: any
): Promise<FacebookPublishResult> => {
  const pageId = String(process.env.FACEBOOK_PAGE_ID || '').trim();
  const accessToken = String(process.env.FACEBOOK_PAGE_ACCESS_TOKEN || '').trim();
  const apiVersion = String(process.env.FACEBOOK_GRAPH_API_VERSION || 'v22.0').trim();
  const publicBase = String(process.env.PUBLIC_FRONTEND_URL || 'https://www.seahomenet.com').replace(/\/+$/, '');

  if (!pageId || !accessToken) {
    throw new Error('Facebook Page publishing is not configured on the server (missing FACEBOOK_PAGE_ID or FACEBOOK_PAGE_ACCESS_TOKEN).');
  }

  const apartmentId = String(apartment?._id || apartment?.id || '');
  const publicPropertyUrl = `${publicBase}/property/${apartmentId}`;
  const caption = buildPropertyFacebookCaption(apartment, publicPropertyUrl);
  const imageUrls = extractPropertyImageUrls(apartment);

  const graphBase = `https://graph.facebook.com/${apiVersion}/${pageId}`;

  // Case 1: Single photo -> POST /{pageId}/photos with caption
  if (imageUrls.length === 1) {
    const res = await fetch(`${graphBase}/photos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        url: imageUrls[0],
        caption,
        published: true,
        access_token: accessToken,
      }),
    });
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok || data?.error) {
      throw new Error(data?.error?.message || `Facebook API error (${res.status})`);
    }
    const postId = String(data.post_id || data.id || '');
    if (!postId) {
      throw new Error('Facebook did not return a valid post ID.');
    }
    return {
      postId,
      postUrl: `https://www.facebook.com/${postId}`,
      caption,
      imageUrls,
    };
  }

  // Case 2: Multiple photos -> upload each unpublished, then attach to a single feed post
  if (imageUrls.length > 1) {
    const mediaIds: string[] = [];
    for (const imgUrl of imageUrls) {
      const uploadRes = await fetch(`${graphBase}/photos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: imgUrl,
          published: false,
          access_token: accessToken,
        }),
      });
      const uploadData: any = await uploadRes.json().catch(() => ({}));
      if (uploadRes.ok && uploadData?.id) {
        mediaIds.push(String(uploadData.id));
      }
    }

    if (mediaIds.length > 0) {
      const feedRes = await fetch(`${graphBase}/feed`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: caption,
          attached_media: mediaIds.map((id) => ({ media_fbid: id })),
          access_token: accessToken,
        }),
      });
      const feedData: any = await feedRes.json().catch(() => ({}));
      if (!feedRes.ok || feedData?.error) {
        throw new Error(feedData?.error?.message || `Facebook feed publish error (${feedRes.status})`);
      }
      const postId = String(feedData.id || '');
      if (!postId) {
        throw new Error('Facebook did not return a valid post ID.');
      }
      return {
        postId,
        postUrl: `https://www.facebook.com/${postId}`,
        caption,
        imageUrls,
      };
    }
  }

  // Case 3: No valid photos -> text + direct link post on /{pageId}/feed
  const feedRes = await fetch(`${graphBase}/feed`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: caption,
      link: publicPropertyUrl,
      access_token: accessToken,
    }),
  });
  const feedData: any = await feedRes.json().catch(() => ({}));
  if (!feedRes.ok || feedData?.error) {
    throw new Error(feedData?.error?.message || `Facebook feed publish error (${feedRes.status})`);
  }
  const postId = String(feedData.id || '');
  if (!postId) {
    throw new Error('Facebook did not return a valid post ID.');
  }
  return {
    postId,
    postUrl: `https://www.facebook.com/${postId}`,
    caption,
    imageUrls,
  };
};
