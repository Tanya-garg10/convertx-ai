import type { IFlagsmith, IFlagsmithFeature, IFlagsmithTrait } from '@flagsmith/flagsmith/types';
import { flagsmith } from './flagsmithClient';

/**
 * Central registry of every Flagsmith flag consumed by ConvertX AI.
 * All values are evaluated at runtime by the official @flagsmith/flagsmith SDK.
 */
export const FLAG_KEYS = {
  CHECKOUT_LAYOUT: 'checkout_layout',
  AI_INSIGHTS_ENABLED: 'ai_insights_enabled',
  ADVANCED_ANALYTICS_ENABLED: 'advanced_analytics_enabled',
  CHECKOUT_PREVIEW_ENABLED: 'checkout_preview_enabled',
  RETURNING_CUSTOMER_BANNER_ENABLED: 'returning_customer_banner_enabled',
  DEMO_TRAFFIC_SIMULATOR_ENABLED: 'demo_traffic_simulator_enabled',
  CHECKOUT_UI_CONFIG: 'checkout_ui_config',
} as const;

export type FeatureFlagKey = (typeof FLAG_KEYS)[keyof typeof FLAG_KEYS];

export interface FeatureFlagDescriptor {
  key: FeatureFlagKey;
  label: string;
  description: string;
  usage: string;
  kind: 'experiment' | 'release' | 'remote_config';
}

export const FEATURE_FLAG_CATALOG: FeatureFlagDescriptor[] = [
  {
    key: FLAG_KEYS.CHECKOUT_LAYOUT,
    label: 'Checkout Layout Experiment',
    description:
      'Multivariate A/B flag driving the primary "Checkout Friction Optimization" experiment (control vs compact).',
    usage: 'Checkout Preview renders Variant A (control/standard) or Variant B (compact) via useExperiment().',
    kind: 'experiment',
  },
  {
    key: FLAG_KEYS.AI_INSIGHTS_ENABLED,
    label: 'AI Insights',
    description: 'Gates the server-side Gemini analysis endpoint usage in the AI Insights view.',
    usage: 'AI Insights panel disables analysis when this flag evaluates to disabled.',
    kind: 'release',
  },
  {
    key: FLAG_KEYS.ADVANCED_ANALYTICS_ENABLED,
    label: 'Advanced Analytics',
    description: 'Controls the advanced funnel and abandonment chart set in Analytics & Results.',
    usage: 'Analytics view hides charts 3-4 (Completed vs Abandoned, Funnel) when disabled.',
    kind: 'release',
  },
  {
    key: FLAG_KEYS.CHECKOUT_PREVIEW_ENABLED,
    label: 'Checkout Preview Access',
    description: 'Feature flag controlling access to the live experiment checkout surface.',
    usage: 'Checkout Preview shows a disabled notice when this flag evaluates to disabled.',
    kind: 'release',
  },
  {
    key: FLAG_KEYS.RETURNING_CUSTOMER_BANNER_ENABLED,
    label: 'Returning Customer Banner',
    description: 'Enables targeted welcome-back messaging for visitors flagged as returning customers.',
    usage: 'Checkout Preview shows a returning-customer banner when the segment trait matches.',
    kind: 'release',
  },
  {
    key: FLAG_KEYS.DEMO_TRAFFIC_SIMULATOR_ENABLED,
    label: 'Demo Traffic Simulator',
    description: 'Controls the simulated Flagsmith traffic runner used for hackathon testing.',
    usage: 'Experiment Lab disables the simulator controls when this flag evaluates to disabled.',
    kind: 'release',
  },
  {
    key: FLAG_KEYS.CHECKOUT_UI_CONFIG,
    label: 'Checkout UI Remote Config',
    description:
      'Remote configuration flag carrying JSON copy/layout settings for the checkout interface.',
    usage:
      'Checkout Preview consumes button label, shipping message, trust/reassurance text and toggles remotely.',
    kind: 'remote_config',
  },
];

/**
 * Gating flags default to ENABLED when the flag does not exist in Flagsmith yet,
 * so the app never breaks before flags are created in the dashboard.
 */
export function isFeatureFlagEnabled(flag: IFlagsmithFeature | null | undefined): boolean {
  if (!flag) return true;
  return flag.enabled !== false;
}

/* ------------------------------------------------------------------ */
/* Remote configuration: checkout_ui_config                            */
/* ------------------------------------------------------------------ */

export interface CheckoutUiConfig {
  button_label: string;
  shipping_message: string;
  show_delivery_estimate: boolean;
  show_trust_message: boolean;
  checkout_reassurance_text: string;
  support_contact_enabled: boolean;
}

export const CHECKOUT_UI_CONFIG_DEFAULTS: CheckoutUiConfig = {
  button_label: 'Place Demo Order · ₹2,499',
  shipping_message: 'Free delivery on orders above ₹1,999',
  show_delivery_estimate: true,
  show_trust_message: true,
  checkout_reassurance_text: 'Secure and simple checkout',
  support_contact_enabled: true,
};

function asBool(v: unknown, fallback: boolean): boolean {
  return typeof v === 'boolean' ? v : fallback;
}

function asString(v: unknown, fallback: string): string {
  return typeof v === 'string' && v.trim().length > 0 ? v : fallback;
}

/**
 * Validates an arbitrary Flagsmith remote-config value into a typed
 * CheckoutUiConfig, falling back to safe local defaults per field.
 */
export function parseCheckoutUiConfig(raw: unknown): CheckoutUiConfig {
  let value = raw;
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value);
    } catch {
      value = null;
    }
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { ...CHECKOUT_UI_CONFIG_DEFAULTS };
  }
  const obj = value as Record<string, unknown>;
  return {
    button_label: asString(obj.button_label, CHECKOUT_UI_CONFIG_DEFAULTS.button_label),
    shipping_message: asString(
      obj.shipping_message,
      CHECKOUT_UI_CONFIG_DEFAULTS.shipping_message
    ),
    show_delivery_estimate: asBool(
      obj.show_delivery_estimate,
      CHECKOUT_UI_CONFIG_DEFAULTS.show_delivery_estimate
    ),
    show_trust_message: asBool(obj.show_trust_message, CHECKOUT_UI_CONFIG_DEFAULTS.show_trust_message),
    checkout_reassurance_text: asString(
      obj.checkout_reassurance_text,
      CHECKOUT_UI_CONFIG_DEFAULTS.checkout_reassurance_text
    ),
    support_contact_enabled: asBool(
      obj.support_contact_enabled,
      CHECKOUT_UI_CONFIG_DEFAULTS.support_contact_enabled
    ),
  };
}

/* ------------------------------------------------------------------ */
/* Visitor traits (Flagsmith Segments targeting inputs)                */
/* ------------------------------------------------------------------ */

export const TRAIT_KEYS = {
  CUSTOMER_TYPE: 'customer_type',
  IS_INTERNAL_TESTER: 'is_internal_tester',
  DEVICE_TYPE: 'device_type',
  ORDER_COUNT: 'order_count',
} as const;

const TRAITS_STORAGE_KEY = 'convertx_visitor_traits';

export interface VisitorTraits {
  customer_type: 'new' | 'returning';
  is_internal_tester: boolean;
  device_type: 'mobile' | 'desktop' | 'tablet';
  order_count: number;
}

export function detectDeviceType(): VisitorTraits['device_type'] {
  if (typeof navigator === 'undefined') return 'desktop';
  const ua = navigator.userAgent || '';
  if (/iPad|Tablet|PlayBook|Silk/i.test(ua)) return 'tablet';
  if (/Mobi|Android|iPhone|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua)) return 'mobile';
  if (typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches) {
    return 'mobile';
  }
  return 'desktop';
}

export function getStoredVisitorTraits(): VisitorTraits {
  const device_type = detectDeviceType();
  if (typeof window === 'undefined') {
    return { customer_type: 'new', is_internal_tester: false, device_type, order_count: 0 };
  }
  try {
    const raw = window.localStorage.getItem(TRAITS_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Partial<VisitorTraits>) : {};
    // One-time bootstrap: ?cx_tester=1 marks this browser as an internal QA user.
    const url = new URLSearchParams(window.location.search);
    const testerParam = url.get('cx_tester');
    const isInternal =
      typeof parsed.is_internal_tester === 'boolean'
        ? parsed.is_internal_tester
        : testerParam === '1' || testerParam === 'true';
    return {
      customer_type: parsed.customer_type === 'returning' ? 'returning' : 'new',
      is_internal_tester: isInternal,
      device_type: parsed.device_type ?? device_type,
      order_count:
        typeof parsed.order_count === 'number' && parsed.order_count >= 0
          ? Math.floor(parsed.order_count)
          : 0,
    };
  } catch {
    return { customer_type: 'new', is_internal_tester: false, device_type, order_count: 0 };
  }
}

export function saveVisitorTraits(traits: VisitorTraits): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TRAITS_STORAGE_KEY, JSON.stringify(traits));
  } catch {
    // storage unavailable; traits remain in-memory for this session
  }
}

function traitsToSdkPayload(traits: VisitorTraits): Record<string, IFlagsmithTrait> {
  return {
    [TRAIT_KEYS.CUSTOMER_TYPE]: traits.customer_type,
    [TRAIT_KEYS.IS_INTERNAL_TESTER]: traits.is_internal_tester,
    [TRAIT_KEYS.DEVICE_TYPE]: traits.device_type,
    [TRAIT_KEYS.ORDER_COUNT]: traits.order_count,
  };
}

/**
 * Pushes the visitor traits to Flagsmith via the official setTraits() API.
 * The SDK re-evaluates flags/segments after traits are updated.
 * Traits are targeting inputs only — never used for authorization.
 */
export async function syncVisitorTraitsToFlagsmith(
  client: IFlagsmith = flagsmith,
  traits?: VisitorTraits
): Promise<boolean> {
  if (!client.initialised) return false;
  const payload = traitsToSdkPayload(traits ?? getStoredVisitorTraits());
  try {
    await client.setTraits(payload);
    return true;
  } catch {
    return false;
  }
}
