import test from 'node:test';
import assert from 'node:assert/strict';
import { LoginSchema, ProjectSchema, AchievementSchema, getValidationErrorMessage } from '../lib/validations';
import { buildCaseStudyResources } from '../lib/sanitize';

test('returns a friendly validation message from zod issues', () => {
  const parsed = LoginSchema.safeParse({ email: '', password: '123' });
  assert.equal(parsed.success, false);

  const message = getValidationErrorMessage(parsed.error);
  assert.ok(message.length > 0);
  assert.match(message, /valid|Password|review/i);
});

test('project slug trims whitespace and optional URLs normalize safely', () => {
  const parsed = ProjectSchema.safeParse({
    slug: ' halalpizzafun ',
    cat: 'Food Delivery',
    title: 'Halal Pizza Fun',
    casePdfUrl: '   ',
    liveUrl: '   ',
    techStack: [],
    overview: [],
    challenge: [],
    solution: [],
    process: [],
    gallery: [],
    results: [],
    additionalLinks: [],
    featured: false,
    published: true,
    order: 0,
  });

  assert.equal(parsed.success, true);
  if (!parsed.success) return;

  assert.equal(parsed.data.slug, 'halalpizzafun');
  assert.equal(parsed.data.casePdfUrl, undefined);
  assert.equal(parsed.data.liveUrl, null);
});

test('project casePdfUrl accepts relative media uploads as valid URLs', () => {
  const parsed = ProjectSchema.safeParse({
    slug: 'halalpizzafun',
    cat: 'Food Delivery',
    title: 'Halal Pizza Fun',
    casePdfUrl: '/uploads/case-study.pdf',
    techStack: [],
    overview: [],
    challenge: [],
    solution: [],
    process: [],
    gallery: [],
    results: [],
    additionalLinks: [],
    featured: false,
    published: true,
    order: 0,
  });

  assert.equal(parsed.success, true);
  if (!parsed.success) return;

  assert.equal(parsed.data.casePdfUrl, 'http://localhost:3000/uploads/case-study.pdf');
});

test('achievement schema requires a title and defaults visibility', () => {
  const invalid = AchievementSchema.safeParse({ title: '   ' });
  assert.equal(invalid.success, false);

  const parsed = AchievementSchema.safeParse({ title: '  AWS Certified  ', issuer: '  AWS  ' });
  assert.equal(parsed.success, true);
  if (!parsed.success) return;

  assert.equal(parsed.data.title, 'AWS Certified');
  assert.equal(parsed.data.issuer, 'AWS');
  assert.equal(parsed.data.published, true);
  assert.equal(parsed.data.order, 0);
});

test('case study resources merge new resources with legacy fields and additional links', () => {
  const resources = buildCaseStudyResources({
    liveUrl: 'https://live.example.com',
    githubUrl: 'https://github.com/example/repo',
    additionalLinks: [
      { label: 'Deck', href: 'https://deck.example.com' },
      { label: 'Notes', url: 'https://notes.example.com' },
    ],
    resources: [{ type: 'link', label: 'Live Demo', value: 'https://live.example.com' }],
  });

  const labels = resources.map((r) => r.label);
  assert.ok(labels.includes('Live Demo'));
  assert.ok(labels.includes('GitHub Repository'));
  assert.ok(labels.includes('Deck'));
  assert.ok(labels.includes('Notes'));

  // A URL already supplied by `resources` is not duplicated by the legacy field.
  assert.equal(
    resources.filter((r) => r.value === 'https://live.example.com').length,
    1
  );
});
