import { CinematicHero } from "../components/hero/CinematicHero";
import { SiteNav } from "../components/site-nav";
import { AboutSection } from "../components/about";
import { ProjectsSection } from "../components/projects";
import { ExperienceSection } from "../components/experience";
import { AchievementsSection } from "../components/achievements";
import { StackSection } from "../components/stack";
import { ServicesSection } from "../components/services";
import { ReviewsSection } from "../components/reviews";
import { ContactSection } from "../components/contact";
import { FooterSection } from "../components/footer";
import {
  getPublicSettings,
  getPublicSocialLinks,
  getPublicProjects,
  getPublicExperiences,
  getPublicServices,
  getPublicTech,
  getPublicReviews,
  getPublicAchievements,
  getPublicAbout
} from "../lib/cms";

export const dynamic = "force-dynamic";

export default async function Page() {
  const [settings, socialLinks, projects, experiences, services, tech, reviews, achievements, about] = await Promise.all([
    getPublicSettings(),
    getPublicSocialLinks(),
    getPublicProjects(),
    getPublicExperiences(),
    getPublicServices(),
    getPublicTech(),
    getPublicReviews(),
    getPublicAchievements(),
    getPublicAbout()
  ]);

  // The achievements chapter is optional. Shift the section numerals so the
  // editorial sequence stays continuous whether or not it is populated.
  const chapterOffset = achievements.length > 0 ? 1 : 0;
  const num = (base: number) => String(base + chapterOffset).padStart(2, "0");

  return (
    <>
      <SiteNav
        name={settings.name}
        email={settings.email}
        availability={settings.availability}
        showAchievements={achievements.length > 0}
      />
      <main>
        <CinematicHero heading={settings.name} />
        <AboutSection
          name={settings.name}
          location={settings.location}
          availability={settings.availability}
          about={about}
        />
        <ProjectsSection projects={projects} />
        <ExperienceSection experiences={experiences} />
        <AchievementsSection achievements={achievements} />
        <StackSection tech={tech} kickerNum={num(4)} />
        <ServicesSection services={services} kickerNum={num(5)} />
        <ReviewsSection reviews={reviews} kickerNum={num(6)} />
        <ContactSection settings={settings} socialLinks={socialLinks} kickerNum={num(7)} />
      </main>
      <FooterSection settings={settings} socialLinks={socialLinks} kickerNum={num(8)} />
    </>
  );
}
