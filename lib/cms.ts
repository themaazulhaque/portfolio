import 'server-only';
import { cache } from 'react';
import { connectDB } from './db';
import {
  Project,
  Experience,
  Service,
  Skill,
  Tech,
  SiteSettings,
  About,
  SocialLink,
  Review,
  Achievement,
} from './models';
import {
  cleanLinks,
  cleanProcess,
  cleanResults,
  cleanStringArray,
  cleanString,
  isNonEmptyString,
  resolveProjectLiveUrl,
} from './sanitize';
import { servedMediaUrl, servedMediaUrlOptional } from './media';
import type {
  PublicExperience,
  PublicProject,
  PublicService,
  PublicSettings,
  PublicAbout,
  PublicSkill,
  PublicSocialLink,
  PublicTech,
  PublicReview,
  PublicAchievement,
} from './types';

export const DEFAULT_SETTINGS: PublicSettings = {
  name: 'Maazul Haque',
  title: 'Software Engineer',
  email: 'hello@maazul.dev',
  phone: '',
  location: 'Dhaka · Worldwide',
  availability: 'available',
  resumeUrl: '',
  seoTitle: '',
  seoDescription: '',
  ogImageUrl: '',
  faviconUrl: '',
  aboutPortrait: '',
};

/**
 * Default copy for the About section. These values mirror the long-standing
 * public content so a missing/empty About document never renders blanks.
 */
export const DEFAULT_ABOUT: PublicAbout = {
  kicker: 'Profile',
  ghostWord: 'PROFILE',
  heading: 'About',
  statementLead: 'Maazul is a software and AI engineer who',
  statementAccent: 'designs, builds, and ships',
  statementTail: 'products that move fast and feel quiet.',
  paragraphs: [
    'He works where interface meets intelligence — turning ideas into fast, precise, quiet products. Eight years across the stack, from pixels to pipelines.',
  ],
  focus: 'AI Products · Web platforms',
  portrait: '',
  portraitAlt: '',
  portraitCaption: 'Portrait · Frame 150',
  published: true,
};

function padNum(index: number): string {
  return String(index + 1).padStart(2, '0');
}

/**
 * Public reads fall back to defaults/empty arrays so the site still renders
 * when the database is unavailable. Those fallbacks previously swallowed the
 * error entirely, which meant a bad credential (e.g. a rotated password)
 * silently blanked every section with no diagnostic. Keep the fallback, but
 * always surface the reason in the server logs.
 */
function reportCmsFailure(operation: string, error: unknown): void {
  console.error(`[cms] ${operation} failed; serving fallback.`, error);
}

export const getPublicSettings = cache(async (): Promise<PublicSettings> => {
  try {
    await connectDB();
    const s = await SiteSettings.findOne().lean();
    if (!s) return DEFAULT_SETTINGS;
    const plain = JSON.parse(JSON.stringify(s)) as Partial<PublicSettings>;
    // Pick the declared fields explicitly. `lean()` returns the raw document,
    // so spreading the whole object would leak retired fields (e.g. the removed
    // `testimonialVideo` value still present in the database) into the public
    // payload rather than leaving them dormant.
    return {
      name: plain.name ?? DEFAULT_SETTINGS.name,
      title: plain.title ?? DEFAULT_SETTINGS.title,
      email: plain.email ?? DEFAULT_SETTINGS.email,
      phone: plain.phone ?? DEFAULT_SETTINGS.phone,
      location: plain.location ?? DEFAULT_SETTINGS.location,
      availability: plain.availability ?? DEFAULT_SETTINGS.availability,
      resumeUrl: servedMediaUrl(plain.resumeUrl ?? DEFAULT_SETTINGS.resumeUrl),
      seoTitle: plain.seoTitle ?? DEFAULT_SETTINGS.seoTitle,
      seoDescription: plain.seoDescription ?? DEFAULT_SETTINGS.seoDescription,
      ogImageUrl: servedMediaUrl(plain.ogImageUrl ?? DEFAULT_SETTINGS.ogImageUrl),
      faviconUrl: servedMediaUrl(plain.faviconUrl ?? DEFAULT_SETTINGS.faviconUrl),
      aboutPortrait: servedMediaUrl(plain.aboutPortrait ?? DEFAULT_SETTINGS.aboutPortrait),
    };
  } catch (error) {
    reportCmsFailure('getPublicSettings', error);
    return DEFAULT_SETTINGS;
  }
});

export const getPublicSocialLinks = cache(async (): Promise<PublicSocialLink[]> => {
  try {
    await connectDB();
    const items = await SocialLink.find({ visible: true }).sort({ order: 1 }).lean();
    return JSON.parse(JSON.stringify(items)) as PublicSocialLink[];
  } catch (error) {
    reportCmsFailure('getPublicSocialLinks', error);
    return [];
  }
});

/**
 * Returns the About section content. Falls back to `DEFAULT_ABOUT` when the
 * document is missing (or the DB is unavailable) so the public section always
 * renders the original editorial copy instead of blanks.
 *
 * `portrait` falls back to the legacy `SiteSettings.aboutPortrait` value so an
 * image uploaded before this section existed keeps working with no migration.
 */
export const getPublicAbout = cache(async (): Promise<PublicAbout> => {
  try {
    await connectDB();
    const doc = await About.findOne().lean();
    if (!doc) return { ...DEFAULT_ABOUT };

    const plain = JSON.parse(JSON.stringify(doc)) as Record<string, unknown>;
    const settings = await getPublicSettings();
    const legacyPortrait = settings.aboutPortrait;

    return {
      kicker: cleanString(plain.kicker) || DEFAULT_ABOUT.kicker,
      ghostWord: cleanString(plain.ghostWord) || DEFAULT_ABOUT.ghostWord,
      heading: cleanString(plain.heading) || DEFAULT_ABOUT.heading,
      statementLead: cleanString(plain.statementLead) || DEFAULT_ABOUT.statementLead,
      statementAccent: cleanString(plain.statementAccent) || DEFAULT_ABOUT.statementAccent,
      statementTail: cleanString(plain.statementTail) || DEFAULT_ABOUT.statementTail,
      paragraphs: Array.isArray(plain.paragraphs)
        ? plain.paragraphs.map((p) => cleanString(p)).filter(Boolean)
        : DEFAULT_ABOUT.paragraphs,
      focus: cleanString(plain.focus) || DEFAULT_ABOUT.focus,
      portrait: servedMediaUrl(cleanString(plain.portrait) || legacyPortrait),
      portraitAlt: cleanString(plain.portraitAlt),
      portraitCaption: cleanString(plain.portraitCaption) || DEFAULT_ABOUT.portraitCaption,
      published: plain.published !== false,
    };
  } catch (error) {
    reportCmsFailure('getPublicAbout', error);
    return { ...DEFAULT_ABOUT };
  }
});

export const getPublicProjects = cache(async (): Promise<PublicProject[]> => {
  try {
    await connectDB();
    const items = await Project.find({ published: true })
      .sort({ order: 1, createdAt: -1 })
      .lean();
    return items.map((doc, i) => {
      const plain = JSON.parse(JSON.stringify(doc)) as Record<string, unknown> & Partial<PublicProject>;
      return {
        _id: String(plain._id ?? ''),
        num: padNum(i),
        slug: String(plain.slug ?? ''),
        cat: String(plain.cat ?? ''),
        title: String(plain.title ?? ''),
        subtitle: String(plain.subtitle ?? ''),
        desc: String(plain.desc ?? ''),
        image: servedMediaUrl(String(plain.image ?? '')),
        coverImage: servedMediaUrl(String(plain.coverImage || plain.image || '')),
        thumbnailImage: servedMediaUrlOptional(plain.thumbnailImage),
        logoImage: servedMediaUrlOptional(plain.logoImage),
        featureBanner: servedMediaUrlOptional(plain.featureBanner),
        client: String(plain.client ?? ''),
        clientWebsite: isNonEmptyString(plain.clientWebsite) ? String(plain.clientWebsite) : undefined,
        year: String(plain.year ?? ''),
        role: String(plain.role ?? ''),
        stack: String(plain.stack ?? ''),
        techStack: Array.isArray(plain.techStack) ? plain.techStack.map((t) => cleanString(t)).filter(Boolean) : [],
        liveUrl: isNonEmptyString(plain.liveUrl) ? String(plain.liveUrl).trim() : null,
        resolvedLiveUrl: resolveProjectLiveUrl({
          liveUrl: plain.liveUrl,
          resources: Array.isArray(plain.resources) ? plain.resources : [],
        }),
        githubUrl: isNonEmptyString(plain.githubUrl) ? String(plain.githubUrl).trim() : undefined,
        repository: isNonEmptyString(plain.repository) ? String(plain.repository).trim() : undefined,
        documentationUrl: isNonEmptyString(plain.documentationUrl) ? String(plain.documentationUrl).trim() : undefined,
        figmaUrl: isNonEmptyString(plain.figmaUrl) ? String(plain.figmaUrl).trim() : undefined,
        casePdfUrl: isNonEmptyString(plain.casePdfUrl) ? String(plain.casePdfUrl).trim() : undefined,
        videoUrl: isNonEmptyString(plain.videoUrl) ? String(plain.videoUrl).trim() : undefined,
        demoCredentials: isNonEmptyString(plain.demoCredentials) ? String(plain.demoCredentials).trim() : undefined,
        overview: cleanStringArray(plain.overview),
        challenge: cleanStringArray(plain.challenge),
        solution: cleanStringArray(plain.solution),
        process: cleanProcess(plain.process),
        gallery: cleanStringArray(plain.gallery)
          .map((url) => servedMediaUrl(url))
          .filter((url) => url.length > 0),
        results: cleanResults(plain.results),
        additionalLinks: cleanLinks(plain.additionalLinks),
        resources: Array.isArray(plain.resources) ? plain.resources
          .filter((r): r is { type: string; label: string; value: string } =>
            r !== null && typeof r === 'object' && typeof (r as Record<string, unknown>).label === 'string' && typeof (r as Record<string, unknown>).value === 'string'
          )
          .map((r) => ({
            type: String(r.type || 'link'),
            label: String(r.label),
            value: String(r.value),
          })) : [],
        featured: plain.featured === true,
        published: plain.published !== false,
      };
    });
  } catch (error) {
    reportCmsFailure('getPublicProjects', error);
    return [];
  }
});

export const getPublicProjectBySlug = cache(async (slug: string): Promise<PublicProject | null> => {
  const all = await getPublicProjects();
  return all.find((p) => p.slug === slug) ?? null;
});

export const getPublicProjectContext = cache(async (slug: string): Promise<{
  project: PublicProject | null;
  prev: PublicProject | null;
  next: PublicProject | null;
}> => {
  const all = await getPublicProjects();
  const idx = all.findIndex((p) => p.slug === slug);

  if (idx === -1) {
    return {
      project: null,
      prev: all.length > 1 ? all[all.length - 1] : null,
      next: all.length > 1 ? all[0] : null,
    };
  }

  const project = all[idx] ?? null;
  const others = all.filter((_, index) => index !== idx);
  if (others.length === 0) {
    return { project, prev: null, next: null };
  }

  if (others.length === 1) {
    return { project, prev: others[0] ?? null, next: null };
  }

  const prev = idx <= 0 ? others[others.length - 1] : all[idx - 1];
  const next = idx === all.length - 1 ? others[0] : all[idx + 1];

  return {
    project,
    prev: prev ?? null,
    next: next ?? null,
  };
});

export const getPublicAdjacentProjects = cache(
  async (slug: string): Promise<{ prev: PublicProject | null; next: PublicProject | null }> => {
    const { prev, next } = await getPublicProjectContext(slug);
    return { prev, next };
  }
);

/**
 * Maps a raw Mongoose Experience document (from JSON serialization) to the
 * public-facing PublicExperience shape. Handles date derivation safely.
 *
 * DB field → Public field:
 *   _id        → _id       (stringified)
 *   (none)     → index     (zero-padded position)
 *   startDate  → year      (first 4 chars)
 *   (none)     → periodEnd (formatted end-period string)
 *   role       → role      (direct)
 *   company    → co        (renamed)
 *   description→ desc      (renamed)
 *   tech       → tech      (direct)
 */
function mapExperienceToPublic(
  doc: Record<string, unknown>,
  position: number
): PublicExperience {
  const startDate = String(doc.startDate ?? '');
  const year = startDate.slice(0, 4) || '';
  const current = doc.current === true;
  const endDate = doc.endDate ? String(doc.endDate) : '';
  const period = doc.period ? String(doc.period) : '';
  const periodEnd = current
    ? '— Present'
    : endDate
      ? `— ${endDate}`
      : period
        ? `— ${period}`
        : '';

  return {
    _id: String(doc._id ?? ''),
    index: padNum(position),
    year,
    periodEnd,
    role: String(doc.role ?? ''),
    co: String(doc.company ?? ''),
    desc: String(doc.description ?? ''),
    tech: Array.isArray(doc.tech) ? doc.tech.map(String) : [],
  };
}

export const getPublicExperiences = cache(async (): Promise<PublicExperience[]> => {
  try {
    await connectDB();
    const items = await Experience.find().sort({ order: 1, createdAt: -1 }).lean();
    return items.map((doc, i) => {
      const plain = JSON.parse(JSON.stringify(doc)) as Record<string, unknown>;
      return mapExperienceToPublic(plain, i);
    });
  } catch (error) {
    reportCmsFailure('getPublicExperiences', error);
    return [];
  }
});

/**
 * Maps a raw Mongoose Service document (from JSON serialization) to the
 * public-facing PublicService shape.
 *
 * DB field → Public field:
 *   _id         → _id    (stringified)
 *   (none)      → index  (zero-padded position)
 *   icon        → tag    (renamed: the short tagline/label)
 *   title       → title  (direct)
 *   description → desc   (renamed for brevity)
 */
function mapServiceToPublic(
  doc: Record<string, unknown>,
  position: number
): PublicService {
  return {
    _id: String(doc._id ?? ''),
    index: padNum(position),
    tag: String(doc.icon ?? ''),
    title: String(doc.title ?? ''),
    desc: String(doc.description ?? ''),
  };
}

export const getPublicServices = cache(async (): Promise<PublicService[]> => {
  try {
    await connectDB();
    const items = await Service.find().sort({ order: 1 }).lean();
    return items.map((doc, i) => {
      const plain = JSON.parse(JSON.stringify(doc)) as Record<string, unknown>;
      return mapServiceToPublic(plain, i);
    });
  } catch (error) {
    reportCmsFailure('getPublicServices', error);
    return [];
  }
});

export const getPublicTech = cache(async (): Promise<PublicTech[]> => {
  try {
    await connectDB();
      const items = await Tech.find().sort({ order: 1 }).lean();
    return items.map((doc) => {
      const plain = JSON.parse(JSON.stringify(doc)) as Record<string, unknown>;
      return {
        _id: String(plain._id ?? ''),
        name: String(plain.name ?? ''),
        cat: String(plain.category ?? ''),
        logo: servedMediaUrl(typeof plain.logo === 'string' ? plain.logo : ''),
        featured: Boolean(plain.featured),
      };
    });
  } catch (error) {
    reportCmsFailure('getPublicTech', error);
    return [];
  }
});

/**
 * Maps a raw Mongoose Skill document (from JSON serialization) to the
 * public-facing PublicSkill shape.
 *
 * DB field → Public field:
 *   _id         → _id         (stringified)
 *   name        → name        (direct)
 *   category    → category    (direct)
 *   proficiency → proficiency (direct)
 *   icon        → icon        (direct, defaults to '')
 *   order       → order       (direct)
 */
function mapSkillToPublic(doc: Record<string, unknown>): PublicSkill {
  return {
    _id: String(doc._id ?? ''),
    name: String(doc.name ?? ''),
    category: String(doc.category ?? ''),
    proficiency: typeof doc.proficiency === 'number' ? doc.proficiency : 100,
    icon: String(doc.icon ?? ''),
    order: typeof doc.order === 'number' ? doc.order : 0,
  };
}

export const getPublicSkills = cache(async (): Promise<PublicSkill[]> => {
  try {
    await connectDB();
    const items = await Skill.find().sort({ category: 1, order: 1 }).lean();
    return items.map((doc) => {
      const plain = JSON.parse(JSON.stringify(doc)) as Record<string, unknown>;
      return mapSkillToPublic(plain);
    });
  } catch (error) {
    reportCmsFailure('getPublicSkills', error);
    return [];
  }
});

/**
 * Returns every published achievement, ordered by the admin-defined `order`
 * (ascending) then newest first. Returns an empty array when none exist, so the
 * public section can render nothing until real credentials are added.
 */
export const getPublicAchievements = cache(async (): Promise<PublicAchievement[]> => {
  try {
    await connectDB();
    const items = await Achievement.find({ published: true })
      .sort({ order: 1, createdAt: -1 })
      .lean();
    return items
      .map((doc) => {
        const plain = JSON.parse(JSON.stringify(doc)) as Record<string, unknown>;
        return {
          _id: String(plain._id ?? ''),
          title: cleanString(plain.title),
          issuer: cleanString(plain.issuer),
          category: cleanString(plain.category),
          issueDate: cleanString(plain.issueDate),
          credentialId: cleanString(plain.credentialId),
          credentialUrl: isNonEmptyString(plain.credentialUrl) ? String(plain.credentialUrl).trim() : undefined,
          description: cleanString(plain.description),
          image: servedMediaUrl(cleanString(plain.image)),
          pdfUrl: servedMediaUrlOptional(plain.pdfUrl),
        };
      })
      .filter((item) => item.title.length > 0);
  } catch (error) {
    reportCmsFailure('getPublicAchievements', error);
    return [];
  }
});

export const getPublicReviews = cache(async (): Promise<PublicReview[]> => {
  try {
    await connectDB();
    const items = await Review.find({ status: 'approved' })
      .sort({ createdAt: -1 })
      .lean();
    return items.map((doc) => {
      const plain = JSON.parse(JSON.stringify(doc)) as Record<string, unknown>;
      return {
        _id: String(plain._id ?? ''),
        name: String(plain.name ?? ''),
        designation: isNonEmptyString(plain.designation) ? String(plain.designation) : '',
        review: String(plain.review ?? ''),
        image: servedMediaUrl(isNonEmptyString(plain.image) ? String(plain.image) : ''),
        createdAt: String(plain.createdAt ?? ''),
      };
    });
  } catch (error) {
    reportCmsFailure('getPublicReviews', error);
    return [];
  }
});
