import { z } from 'zod';

export function getValidationErrorMessage(error: z.ZodError | null | undefined): string {
  if (!error?.issues?.length) {
    return 'Please review the provided information and try again.';
  }

  const firstIssue = error.issues[0];
  const field = firstIssue.path?.filter((part) => typeof part === 'string' || typeof part === 'number').join('.') || '';
  const fallback = firstIssue.message || 'Please review the provided information and try again.';

  if (!field) {
    return fallback;
  }

  return `${field}: ${fallback}`;
}

function normalizeOptionalUrlInput(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;

  const trimmed = value.trim();
  if (!trimmed) return undefined;

  if (trimmed.startsWith('/')) {
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000';

    try {
      return new URL(trimmed, baseUrl).toString();
    } catch {
      return trimmed;
    }
  }

  return trimmed;
}

function optionalUrlField() {
  return z.preprocess(normalizeOptionalUrlInput, z.string().url().optional());
}

function optionalNullableUrlField() {
  return z
    .preprocess(normalizeOptionalUrlInput, z.string().url().optional())
    .transform((value) => value ?? null);
}

// ==========================================
// LOGIN
// ==========================================
export const LoginSchema = z.object({
  email: z.string().email({ message: 'Enter a valid email address' }).trim().toLowerCase(),
  password: z.string().min(6, { message: 'Password must be at least 6 characters' }),
});
export type LoginInput = z.infer<typeof LoginSchema>;

// ==========================================
// PROJECT
// ==========================================
export const ProcessStepSchema = z.object({
  step: z.string().min(1),
  title: z.string().min(1),
  desc: z.string().min(1),
});

export const ResultSchema = z.object({
  metric: z.string().min(1),
  label: z.string().min(1),
});

export const AdditionalLinkSchema = z.object({
  label: z.string().min(1).trim(),
  url: z.string().min(1).trim(),
});

export const RESOURCE_TYPES = [
  'link', 'github', 'figma', 'video', 'documentation', 'other',
  'pdf', 'apk', 'image', 'zip', 'download',
] as const;
export type ResourceType = (typeof RESOURCE_TYPES)[number];

/** Resource types whose value is a URL (rather than an uploaded file). */
const RESOURCE_URL_TYPES: ReadonlySet<ResourceType> = new Set([
  'link', 'github', 'figma', 'video', 'documentation', 'other',
]);

export function isValidHttpUrl(value: string): URL | null {
  try {
    const url = new URL(value);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return url;
  } catch {
    return null;
  }
}

export const ResourceSchema = z.object({
  type: z.enum(RESOURCE_TYPES).default('link'),
  label: z.string().min(1, 'Resource label is required').trim(),
  value: z.string().min(1, 'Resource value is required').trim(),
}).superRefine((resource, ctx) => {
  if (!RESOURCE_URL_TYPES.has(resource.type)) return;
  const url = isValidHttpUrl(resource.value);
  if (!url) {
    ctx.addIssue({
      code: 'custom',
      path: ['value'],
      message: 'Must be a valid http(s) URL',
    });
    return;
  }
  if (resource.type === 'github') {
    const host = url.hostname.toLowerCase();
    if (host !== 'github.com' && host !== 'www.github.com') {
      ctx.addIssue({
        code: 'custom',
        path: ['value'],
        message: 'Must be a GitHub URL',
      });
    }
  }
});

export const ProjectSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(1, 'Slug is required')
    .regex(/^[a-z0-9-]+$/, 'Slug must be lowercase alphanumeric and hyphens only'),
  cat: z.string().trim().min(1, 'Category is required'),
  title: z.string().trim().min(1, 'Title is required'),
  subtitle: z.string().optional().or(z.literal('')),
  desc: z.string().optional().or(z.literal('')),
  image: z.string().optional().or(z.literal('')).transform(v => v === '' ? undefined : v),
  coverImage: z.string().optional().or(z.literal('')).transform(v => v === '' ? undefined : v),
  thumbnailImage: z.string().optional().or(z.literal('')).transform(v => v === '' ? undefined : v),
  logoImage: z.string().optional().or(z.literal('')).transform(v => v === '' ? undefined : v),
  featureBanner: z.string().optional().or(z.literal('')).transform(v => v === '' ? undefined : v),
  mobileScreenshot: z.string().optional().or(z.literal('')).transform(v => v === '' ? undefined : v),
  desktopScreenshot: z.string().optional().or(z.literal('')).transform(v => v === '' ? undefined : v),
  tabletScreenshot: z.string().optional().or(z.literal('')).transform(v => v === '' ? undefined : v),
  client: z.string().optional().or(z.literal('')),
  clientWebsite: optionalUrlField(),
  year: z.string().optional().or(z.literal('')),
  role: z.string().optional().or(z.literal('')),
  stack: z.string().optional().or(z.literal('')),
  techStack: z.array(z.string()).default([]),
  liveUrl: optionalNullableUrlField(),
  githubUrl: optionalUrlField(),
  repository: optionalUrlField(),
  documentationUrl: optionalUrlField(),
  figmaUrl: optionalUrlField(),
  casePdfUrl: optionalUrlField(),
  videoUrl: optionalUrlField(),
  demoCredentials: z.string().optional().or(z.literal('')).transform(v => v === '' ? undefined : v),
  overview: z.array(z.string()).default([]),
  challenge: z.array(z.string()).default([]),
  solution: z.array(z.string()).default([]),
  process: z.array(ProcessStepSchema).default([]),
  gallery: z.array(z.string()).default([]),
  results: z.array(ResultSchema).default([]),
  additionalLinks: z.array(AdditionalLinkSchema).default([]),
  resources: z.array(ResourceSchema).default([]),
  featured: z.boolean().default(false),
  published: z.boolean().default(true),
  order: z.number().default(0),
});
export type ProjectInput = z.infer<typeof ProjectSchema>;

// ==========================================
// EXPERIENCE
// ==========================================
export const ExperienceSchema = z.object({
  company: z.string().trim().min(1, 'Company is required'),
  role: z.string().trim().min(1, 'Role is required'),
  period: z.string().trim().min(1, 'Period is required'),
  startDate: z.string().trim().min(1, 'Start date is required'),
  endDate: z.string().optional(),
  current: z.boolean().default(false),
  description: z.string().default(''),
  tech: z.array(z.string()).default([]),
  order: z.number().default(0),
});
export type ExperienceInput = z.infer<typeof ExperienceSchema>;

// ==========================================
// SKILL
// ==========================================
export const SkillSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  category: z.string().min(1, 'Category is required'),
  proficiency: z.number().min(0).max(100).default(100),
  icon: z.string().optional(),
  order: z.number().default(0),
});
export type SkillInput = z.infer<typeof SkillSchema>;

// ==========================================
// SERVICE
// ==========================================
export const ServiceSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  description: z.string().default(''),
  icon: z.string().optional(),
  order: z.number().default(0),
});
export type ServiceInput = z.infer<typeof ServiceSchema>;

// ==========================================
// TECH STACK ITEM
// ==========================================
export const TechSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  category: z.string().optional().or(z.literal('')),
  logo: z.string().optional().or(z.literal('')),
  order: z.number().default(0),
  featured: z.boolean().default(false),
});
export type TechInput = z.infer<typeof TechSchema>;

// ==========================================
// ACHIEVEMENT
// ==========================================
export const AchievementSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(160, 'Title is too long'),
  issuer: z.string().trim().max(160, 'Issuer is too long').optional().or(z.literal('')),
  category: z.string().trim().max(80, 'Category is too long').optional().or(z.literal('')),
  issueDate: z.string().trim().max(40, 'Issue date is too long').optional().or(z.literal('')),
  credentialId: z.string().trim().max(160, 'Credential ID is too long').optional().or(z.literal('')),
  credentialUrl: optionalUrlField(),
  description: z.string().trim().max(2000, 'Description is too long').optional().or(z.literal('')),
  image: z.string().optional().or(z.literal('')).transform((v) => (v === '' ? undefined : v)),
  pdfUrl: optionalUrlField(),
  order: z.number().default(0),
  published: z.boolean().default(true),
});
export type AchievementInput = z.infer<typeof AchievementSchema>;

// ==========================================
// TESTIMONIAL
// ==========================================
export const TestimonialSchema = z.object({
  author: z.string().min(1, 'Author is required'),
  role: z.string().min(1, 'Role is required'),
  company: z.string().optional(),
  avatar: z.string().optional(),
  content: z.string().min(1, 'Content is required'),
  rating: z.number().min(1).max(5).default(5),
  order: z.number().default(0),
  published: z.boolean().default(true),
});
export type TestimonialInput = z.infer<typeof TestimonialSchema>;

// ==========================================
// CONTACT MESSAGE (public form)
// ==========================================
export const ContactMessageSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(120, 'Name is too long'),
  email: z.string().email('Enter a valid email address').trim().toLowerCase().max(254, 'Email is too long'),
  subject: z.string().trim().max(200, 'Subject is too long').optional().or(z.literal('')),
  message: z.string().trim().min(1, 'Message is required').max(5000, 'Message is too long'),
});
export type ContactMessageInput = z.infer<typeof ContactMessageSchema>;

// ==========================================
// REVIEW
// ==========================================
export const ReviewSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100, 'Name is too long'),
  email: z.string().email('Valid email is required').trim().max(254, 'Email is too long'),
  designation: z.string().trim().max(100, 'Designation is too long').optional().or(z.literal('')),
  review: z.string().trim().min(10, 'Review must be at least 10 characters').max(2000, 'Review is too long'),
  image: z.string().optional().or(z.literal('')),
});
export type ReviewInput = z.infer<typeof ReviewSchema>;

export const ReviewAdminSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100),
  email: z.string().email().trim().max(254).optional().or(z.literal('')),
  designation: z.string().trim().max(100).optional().or(z.literal('')),
  review: z.string().trim().min(10).max(2000),
  image: z.string().optional().or(z.literal('')),
  status: z.enum(['pending', 'approved', 'rejected']),
});
export type ReviewAdminInput = z.infer<typeof ReviewAdminSchema>;

// ==========================================
// SITE SETTINGS
// ==========================================
export const SiteSettingsSchema = z.object({
  name: z.string().default(''),
  title: z.string().default(''),
  email: z.string().email().or(z.literal('')).default(''),
  phone: z.string().optional(),
  location: z.string().optional(),
  availability: z.string().default('available'),
  resumeUrl: z.string().optional(),
  seoTitle: z.string().optional(),
  seoDescription: z.string().optional(),
  ogImageUrl: z.string().optional(),
  faviconUrl: z.string().optional(),
  /**
   * Legacy portrait URL, retained only for backward-compatible reads. Editing
   * happens in the About section via `AboutSchema`; Settings no longer writes it.
   */
  aboutPortrait: z.string().optional().or(z.literal('')),
});
export type SiteSettingsInput = z.infer<typeof SiteSettingsSchema>;

// ==========================================
// ABOUT (public profile section)
// ==========================================
export const AboutSchema = z.object({
  kicker: z.string().trim().min(1, 'Kicker is required').max(60, 'Kicker is too long'),
  ghostWord: z.string().trim().max(60, 'Ghost word is too long').optional().or(z.literal('')),
  heading: z.string().trim().min(1, 'Heading is required').max(120, 'Heading is too long'),
  statementLead: z.string().trim().max(400, 'Statement is too long').optional().or(z.literal('')),
  statementAccent: z.string().trim().max(200, 'Accent is too long').optional().or(z.literal('')),
  statementTail: z.string().trim().max(400, 'Statement is too long').optional().or(z.literal('')),
  paragraphs: z.array(z.string().trim().max(2000, 'Paragraph is too long')).default([]),
  focus: z.string().trim().max(200, 'Focus is too long').optional().or(z.literal('')),
  portrait: z.string().trim().max(1000).optional().or(z.literal('')),
  portraitAlt: z.string().trim().max(200, 'Alternative text is too long').optional().or(z.literal('')),
  portraitCaption: z.string().trim().max(200, 'Caption is too long').optional().or(z.literal('')),
  published: z.boolean().default(true),
});
export type AboutInput = z.infer<typeof AboutSchema>;

// ==========================================
// SOCIAL LINK
// ==========================================
export const SocialLinkSchema = z.object({
  platform: z.string().trim().min(1, 'Platform is required'),
  url: z
    .string()
    .trim()
    .url('Must be a valid URL'),
  order: z.number().default(0),
  visible: z.boolean().default(true),
});
export type SocialLinkInput = z.infer<typeof SocialLinkSchema>;

// ==========================================
// REORDER
// ==========================================
export const ReorderSchema = z.object({
  ids: z.array(z.string()).min(1),
});
export type ReorderInput = z.infer<typeof ReorderSchema>;
