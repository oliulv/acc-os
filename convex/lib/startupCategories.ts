import { v } from 'convex/values'
import type { CategoryKey } from './scoring'

/**
 * Startup business categories. Founders answer a handful of questions during
 * onboarding; `categorizeStartup` maps the answers to one category, and each
 * category weights the leaderboard metrics that actually matter for that
 * type of business. Weights in each row sum to 1.
 */

export const BUSINESS_CATEGORIES = [
  'saas',
  'marketplace',
  'consumer',
  'hardware',
  'services',
  'deeptech',
] as const
export type BusinessCategory = (typeof BUSINESS_CATEGORIES)[number]

export const businessCategoryValidator = v.union(
  v.literal('saas'),
  v.literal('marketplace'),
  v.literal('consumer'),
  v.literal('hardware'),
  v.literal('services'),
  v.literal('deeptech')
)

export const CATEGORY_INFO: Record<
  BusinessCategory,
  { label: string; description: string; metrics: string }
> = {
  saas: {
    label: 'B2B Software',
    description: 'Recurring software revenue from businesses.',
    metrics: 'MRR growth and shipping velocity',
  },
  marketplace: {
    label: 'Marketplace',
    description: 'Connecting buyers and sellers, earning on transactions.',
    metrics: 'Transaction revenue growth and traffic',
  },
  consumer: {
    label: 'Consumer App',
    description: 'Products used directly by individuals.',
    metrics: 'Traffic / user growth',
  },
  hardware: {
    label: 'Hardware & Physical Product',
    description: 'Physical products, devices or manufactured goods.',
    metrics: 'Revenue (sales) and build progress',
  },
  services: {
    label: 'Services & Agency',
    description: 'Revenue from delivering work for clients.',
    metrics: 'Revenue growth and consistent weekly progress',
  },
  deeptech: {
    label: 'Deep Tech & Research',
    description: 'Long R&D cycles before revenue.',
    metrics: 'Shipping velocity and consistent weekly progress',
  },
}

export const CATEGORY_METRIC_WEIGHTS: Record<BusinessCategory, Record<CategoryKey, number>> = {
  saas: { revenue: 0.4, traffic: 0.15, github: 0.3, updates: 0.15 },
  marketplace: { revenue: 0.35, traffic: 0.35, github: 0.15, updates: 0.15 },
  consumer: { revenue: 0.15, traffic: 0.45, github: 0.25, updates: 0.15 },
  hardware: { revenue: 0.4, traffic: 0.15, github: 0.2, updates: 0.25 },
  services: { revenue: 0.55, traffic: 0.15, github: 0.05, updates: 0.25 },
  deeptech: { revenue: 0.1, traffic: 0.1, github: 0.5, updates: 0.3 },
}

export const CATEGORY_QUESTIONS: Array<{
  id: string
  question: string
  options: Array<{ value: string; label: string }>
}> = [
  {
    id: 'customer',
    question: 'Who pays you (or will pay you)?',
    options: [
      { value: 'business', label: 'Businesses' },
      { value: 'consumer', label: 'Individual consumers' },
      { value: 'both_sides', label: 'Both sides of a transaction' },
    ],
  },
  {
    id: 'product',
    question: 'What are you selling?',
    options: [
      { value: 'software', label: 'Software' },
      { value: 'physical', label: 'A physical product' },
      { value: 'service', label: 'A service / expertise' },
      { value: 'research', label: 'Technology still in R&D' },
    ],
  },
  {
    id: 'revenue',
    question: 'How do you make money?',
    options: [
      { value: 'subscription', label: 'Subscriptions' },
      { value: 'commission', label: 'Commission / take rate' },
      { value: 'one_off', label: 'One-off sales or projects' },
      { value: 'none_yet', label: 'Not yet decided' },
    ],
  },
  {
    id: 'growth',
    question: 'What best signals progress for you right now?',
    options: [
      { value: 'revenue', label: 'Paying customers / revenue' },
      { value: 'users', label: 'Users and traffic' },
      { value: 'build', label: 'Building the product / tech' },
    ],
  },
]

/** Deterministic mapping from onboarding answers to a business category. */
export function categorizeStartup(answers: Record<string, string>): BusinessCategory {
  const { customer, product, revenue, growth } = answers
  if (product === 'research') return 'deeptech'
  if (product === 'physical') return 'hardware'
  if (product === 'service') return 'services'
  if (customer === 'both_sides' || revenue === 'commission') return 'marketplace'
  if (customer === 'consumer') return 'consumer'
  if (customer === 'business' && (revenue === 'subscription' || growth === 'revenue')) return 'saas'
  if (growth === 'users') return 'consumer'
  if (growth === 'build') return 'deeptech'
  return 'saas'
}
