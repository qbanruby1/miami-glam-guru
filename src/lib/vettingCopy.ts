export const VETTING_CHECKS = [
  { key: 'license_verified', label: 'Active medical license status', phrase: 'active medical license status' },
  { key: 'npi_checked', label: 'NPI registry checked', phrase: null },
  {
    key: 'board_certified',
    label: 'Recognized surgical board certification (e.g., ABPS for plastic surgery—not self-designated cosmetic boards)',
    phrase: 'recognized surgical board certification (e.g., ABPS for plastic surgery—not self-designated cosmetic boards)',
  },
  {
    key: 'facility_accredited',
    label: 'AAAASF / Joint Commission / QUAD A surgical suite accreditation',
    phrase: 'AAAASF / Joint Commission / QUAD A surgical suite accreditation',
  },
  {
    key: 'anesthesia_qualified',
    label: 'Board-certified MD/DO anesthesiologist or CRNA staffing',
    phrase: 'board-certified MD/DO anesthesiologist or CRNA staffing',
  },
  {
    key: 'transfer_agreement',
    label: 'Emergency transfer agreements with a nearby accredited hospital',
    phrase: 'emergency transfer agreements with a nearby accredited hospital',
  },
  {
    key: 'disciplinary_reviewed',
    label: 'State board disciplinary history',
    phrase: 'state board disciplinary history',
  },
] as const

export type VettingCheckKey = (typeof VETTING_CHECKS)[number]['key']

export const LOOKUPS = [
  { href: 'https://profile.tmb.state.tx.us/Search.aspx', label: 'Texas Medical Board license search' },
  { href: 'https://npiregistry.cms.hhs.gov/search', label: 'NPI Registry' },
  { href: 'https://www.certificationmatters.org/', label: 'ABMS Certification Matters' },
] as const
