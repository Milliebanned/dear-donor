import type { OrgSettings } from './types.ts';

// The fictional charity behind the sample files.
export const SAMPLE_ORG: OrgSettings = {
  name: 'Larkspur Street Food Pantry',
  address: '210 Larkspur Street, Alder Falls, OR 97401',
  ein: '00-0000000 (sample)',
  signer: 'Deb Alvarado',
  signerTitle: 'Volunteer Treasurer',
  impactPerDollar: 3,
  impactUnit: 'meals',
  yearFacts:
    'In 2026 the pantry served 1,240 families, opened on Saturday mornings from June, ran a summer lunch program for 180 children, and packed 400 Thanksgiving boxes.',
  giveUrl: 'https://dear-donor.netlify.app/',
  year: 2026,
};
