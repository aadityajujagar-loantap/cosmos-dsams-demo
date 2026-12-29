export interface MasterValueItem {
  id?: number;
  meta_key?: string;
  meta_value?: string;
  key?: string;
  value?: string;
  name?: string;
  label?: string;
}

/**
 * Safely extract display string from any master value item representation
 */
function getItemValue(item: any): string {
  if (!item) return '';
  if (typeof item === 'string') return item.trim();
  return (item.meta_value || item.value || item.name || item.label || '').trim();
}

/**
 * Safely extract key prefix from any master value item representation
 */
function getItemKey(item: any): string {
  if (!item || typeof item === 'string') return '';
  return (item.meta_key || item.key || '').trim().toUpperCase();
}

const FALLBACK_LOAN_PURPOSES: Record<string, string[]> = {
  HOME_LOAN_NEW: ["Purchase of Residential Property"],
  HOME_LOAN_RESALE: ["Purchase of Residential Property"],
  HOME_LOAN_CONSTRUCTION: ["Construction of Residential Property"],
  HOME_LOAN_TAKEOVER: ["Takeover of existing Home Loan"],
  COSMO_TOPUP: ["Home Civil Repaires/ Renovation", "Home Appliances/ Furniture/ Interior Decoration"],
  NEW_CAR: ["To Purchase New Car for Personal Use"],
  COMMERCIAL_VEHICLE: ["To Purchase New Commercial Vehicle for passenger and Goods Transport"],
  SMALL_BUSINESS: ["Expansion of Business", "Other"],
  COSMO_UDYOG: ["Expansion of Business", "Other"],
  EDUCATION: ["Higher Education In India/Abroad"],
  MORTGAGE: [
    "Consumption of Education Purpose",
    "Home Repaires",
    "Home Appliances/ Furniture",
    "Medical Expenses of Family Members",
    "Repayments of Debts",
    "Expansion of Business",
    "Others"
  ],
  PHARMA: ["Expansion of Business", "Others"],
  HELLO_DOCTOR: [
    "For setting up clinic / hospital",
    "For purchase of equipment's / furniture / fixtures at the clinic or hospital",
    "Renovation of Clinic / Hospital"
  ]
};

/**
 * Dynamically filter Loan Purpose values fetched directly from backend API
 * (/api/master-values/dropdown?call_type=loan_purpose).
 *
 * Values are strictly loaded from database (LoanPurposeSeeder).
 */
export function getLoanPurposeOptionsFromApi(
  apiPurposes?: any[],
  productName?: string,
  loanTypeName?: string
): string[] {
  const combined = `${productName || ''} ${loanTypeName || ''}`.toLowerCase().trim();

  // Normalize API purposes list
  const validApiItems = Array.isArray(apiPurposes) ? apiPurposes.filter(Boolean) : [];

  const matchedPrefixes: string[] = [];

  if (combined.includes('cosmo topup') || combined.includes('delight') || combined.includes('top up') || combined.includes('top-up')) {
    matchedPrefixes.push('COSMO_TOPUP');
  } else if (combined.includes('mortgage') || combined.includes('lap')) {
    matchedPrefixes.push('MORTGAGE');
  } else if ((combined.includes('new') || combined.includes('purchase')) && (combined.includes('home') || combined.includes('housing'))) {
    matchedPrefixes.push('HOME_LOAN_NEW');
  } else if (combined.includes('resale') && (combined.includes('home') || combined.includes('housing'))) {
    matchedPrefixes.push('HOME_LOAN_RESALE');
  } else if (combined.includes('construction') && (combined.includes('home') || combined.includes('housing'))) {
    matchedPrefixes.push('HOME_LOAN_CONSTRUCTION');
  } else if (combined.includes('takeover') && (combined.includes('home') || combined.includes('housing'))) {
    matchedPrefixes.push('HOME_LOAN_TAKEOVER');
  } else if (combined.includes('home') || combined.includes('housing')) {
    matchedPrefixes.push('HOME_LOAN_NEW', 'HOME_LOAN_RESALE', 'HOME_LOAN_CONSTRUCTION', 'HOME_LOAN_TAKEOVER', 'COSMO_TOPUP');
  } else if (combined.includes('commercial vehicle') || combined.includes('comm. vehicle') || combined.includes('cv')) {
    matchedPrefixes.push('COMMERCIAL_VEHICLE');
  } else if (combined.includes('car') || combined.includes('four wheeler') || combined.includes('auto')) {
    matchedPrefixes.push('NEW_CAR');
  } else if (combined.includes('small business')) {
    matchedPrefixes.push('SMALL_BUSINESS');
  } else if (combined.includes('udyog')) {
    matchedPrefixes.push('COSMO_UDYOG');
  } else if (combined.includes('education')) {
    matchedPrefixes.push('EDUCATION');
  } else if (combined.includes('pharma')) {
    matchedPrefixes.push('PHARMA');
  } else if (combined.includes('doctor')) {
    matchedPrefixes.push('HELLO_DOCTOR');
  }

  if (validApiItems.length === 0) {
    if (matchedPrefixes.length > 0) {
      const fallbackList: string[] = [];
      matchedPrefixes.forEach((p) => {
        if (FALLBACK_LOAN_PURPOSES[p]) fallbackList.push(...FALLBACK_LOAN_PURPOSES[p]);
      });
      if (fallbackList.length > 0) {
        return Array.from(new Set(fallbackList));
      }
    }
    return [
      "Purchase of Residential Property",
      "Construction of Residential Property",
      "Takeover of existing Home Loan",
      "Home Civil Repaires/ Renovation"
    ];
  }

  // 1. Try prefix-matching against API purposes if available
  if (matchedPrefixes.length > 0) {
    const filtered = validApiItems.filter((item) => {
      const key = getItemKey(item);
      const val = getItemValue(item);
      if (!val) return false;
      if (!key) return true; // If key missing, include item
      return matchedPrefixes.some((prefix) => key.startsWith(prefix));
    });

    if (filtered.length > 0) {
      const results = Array.from(new Set(filtered.map(getItemValue))).filter(Boolean);
      if (results.length > 0) return results;
    }
  }

  // 2. Return all unique non-empty purpose values from API
  return Array.from(new Set(validApiItems.map(getItemValue))).filter(Boolean);
}

