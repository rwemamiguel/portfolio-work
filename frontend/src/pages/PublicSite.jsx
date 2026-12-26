import { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client.js';
import { initCalEmbed } from '../lib/calEmbed.js';
import { normalizeSettings } from '../lib/brand.js';
import useSeo from '../lib/useSeo.js';
import { getVisitorSocket } from '../lib/socket.js';
import Navbar from '../components/Navbar.jsx';
import Hero from '../components/Hero.jsx';
import About from '../components/About.jsx';
import Experience from '../components/Experience.jsx';
import Projects from '../components/Projects.jsx';
import Skills from '../components/Skills.jsx';
import GithubSection from '../components/GithubSection.jsx';
import Testimonials from '../components/Testimonials.jsx';
import BlogSection from '../components/BlogSection.jsx';
import Contact from '../components/Contact.jsx';
import Footer from '../components/Footer.jsx';
import { HomeSkeleton } from '../components/Skeleton.jsx';

// Fallback order used until settings load or if the saved order is incomplete.
const DEFAULT_ORDER = ['hero', 'about', 'skills', 'projects', 'experience', 'github', 'testimonials', 'blog', 'contact'];

export default function PublicSite() {
  const [settings, setSettings] = useState(null);
  const [projects, setProjects] = useState([]);
  const [skills, setSkills] = useState([]);
  const [experience, setExperience] = useState([]);
  const [testimonials, setTestimonials] = useState([]);
  const [posts, setPosts] = useState([]);
  const [github, setGithub] = useState(null);
  const [activeSection, setActiveSection] = useState('hero');
  const [scrollPct, setScrollPct] = useState(0);
  const [booted, setBooted] = useState(false);

  // ------------------------------------------------------------------ data
  useEffect(function () {
    initCalEmbed();
    let active = true;
    let remaining = 7;
    function settle() {
      remaining -= 1;
      if (active && remaining <= 0) setBooted(true);
    }

    api.getSettings().then(function (data) { if (active) setSettings(data); }).catch(function () {}).finally(settle);
    api.getProjects().then(function (data) { if (active) setProjects(Array.isArray(data) ? data : []); }).catch(function () {}).finally(settle);
    api.getSkills().then(function (data) { if (active) setSkills(Array.isArray(data) ? data : []); }).catch(function () {}).finally(settle);
    api.getExperience().then(function (data) { if (active) setExperience(Array.isArray(data) ? data : []); }).catch(function () {}).finally(settle);
    api.getTestimonials().then(function (data) { if (active) setTestimonials(Array.isArray(data) ? data : []); }).catch(function () {}).finally(settle);
    api.getPosts().then(function (data) { if (active) setPosts(Array.isArray(data) ? data : []); }).catch(function () {}).finally(settle);
    api.getGithub()
      .then(function (data) { if (active) setGithub({ state: 'ready', data: data }); })
      .catch(function () { if (active) setGithub({ state: 'error', data: null }); })
      .finally(settle);

    return function () { active = false; };
  }, []);

  // Settings changes made in the admin panel appear without a refresh.
  useEffect(function () {
    const socket = getVisitorSocket();
    function onUpdate(next) {
      if (next && typeof next === 'object') setSettings(normalizeSettings(next));
    }
    socket.on('settings:update', onUpdate);
    return function () { socket.off('settings:update', onUpdate); };
  }, []);

  // ---------------------------------------------------------- search metadata
  const fullName = settings?.fullName || '';
  const role = settings?.title || 'Software Engineer';
  useSeo({
    title: settings ? (settings.seoTitle || (fullName ? fullName + ' | ' + role : role)) : undefined,
    description: settings ? (settings.seoDescription || settings.tagline) : undefined,
    image: settings ? (settings.seoImage || settings.photoUrl) : undefined,
    siteName: fullName || undefined,
    path: '/',
  });

  // ------------------------------------------------------------- composition
  // A section is hidden when switched off in settings OR when it has no content.
  const sectionState = useMemo(function () {
    const enabled = settings?.sections || {};
    const empty = {
      hero: false,
      about: false,
      skills: skills.length === 0,
      projects: projects.length === 0,
      experience: experience.length === 0,
      github: !github || (github.state === 'ready' && (!github.data || !github.data.username || !Array.isArray(github.data.repos) || github.data.repos.length === 0)),
      testimonials: testimonials.length === 0,
      blog: posts.length === 0,
      contact: false,
    };
    const saved = Array.isArray(settings?.sectionOrder) ? settings.sectionOrder : [];
    const order = (saved.length ? saved : DEFAULT_ORDER).filter(function (key) {
      return DEFAULT_ORDER.indexOf(key) !== -1;
    });
    DEFAULT_ORDER.forEach(function (key) { if (order.indexOf(key) === -1) order.push(key); });

    const hidden = [];
    const visible = [];
    order.forEach(function (key) {
      const off = enabled[key] === false;
      if (off || empty[key]) hidden.push(key);
      else visible.push(key);
    });
    return { order: order, visible: visible, hidden: hidden };
  }, [settings, skills.length, projects.length, experience.length, testimonials.length, posts.length, github]);

  const visibleSection = function (key) { return sectionState.visible.indexOf(key) !== -1; };
  const nextAfterHero = sectionState.visible.find(function (key) { return key !== 'hero'; }) || '';

  // ------------------------------------------------------------ scroll effects
  useEffect(function () {
    function onScroll() {
      const doc = document.documentElement;
      const total = doc.scrollHeight - doc.clientHeight;
      setScrollPct(total > 0 ? (window.scrollY / total) * 100 : 0);
    }
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return function () { window.removeEventListener('scroll', onScroll); };
  }, []);

  // Highlight the nav link of the section currently in the viewport.
  // A scroll-position calculation keeps Projects highlighted for the entire
  // projects section instead of letting adjacent observers fight each other.
  const sectionSignature = sectionState.visible.join(',');
  useEffect(function () {
    const ids = sectionState.visible;
    if (!ids.length) return undefined;
    let frame = 0;

    function computeActive() {
      const probe = window.scrollY + Math.min(window.innerHeight * 0.36, 300) + 96;
      let current = ids[0];
      ids.forEach(function (id) {
        const el = document.getElementById(id);
        if (!el) return;
        const top = el.getBoundingClientRect().top + window.scrollY;
        if (top <= probe) current = id;
      });
      const doc = document.documentElement;
      if (window.innerHeight + window.scrollY >= doc.scrollHeight - 4) current = ids[ids.length - 1];
      setActiveSection(function (previous) { return previous === current ? previous : current; });
    }

    function onScroll() {
      if (frame) return;
      frame = window.requestAnimationFrame(function () {
        frame = 0;
        computeActive();
      });
    }

    computeActive();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return function () {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [sectionSignature, booted]);

  // Fade-in reveal animation as sections enter the viewport.
  useEffect(function () {
    if (typeof IntersectionObserver === 'undefined') return undefined;
    const nodes = document.querySelectorAll('.reveal');
    if (!nodes.length) return undefined;
    const observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    nodes.forEach(function (node) { observer.observe(node); });
    return function () { observer.disconnect(); };
  }, [sectionSignature, settings, booted]);

  const sections = {
    hero: (
      <Hero
        settings={settings}
        projectCount={projects.length}
        experienceCount={experience.length}
        skills={skills}
        projectsVisible={visibleSection('projects')}
        scrollTargetId={nextAfterHero}
      />
    ),
    about: (
      <About
        settings={settings}
        projectCount={projects.length}
        skillCount={skills.length}
        experienceCount={experience.length}
      />
    ),
    skills: <Skills skills={skills} />,
    projects: <Projects projects={projects} settings={settings} />,
    experience: <Experience items={experience} />,
    github: <GithubSection github={github} />,
    testimonials: <Testimonials items={testimonials} />,
    blog: <BlogSection posts={posts} settings={settings} />,
    contact: <Contact settings={settings} />,
  };

  return (
    <>
      <div id="scroll-progress" style={{ width: scrollPct + '%' }} aria-hidden="true" />

      <Navbar
        calendarUrl={settings?.calendarUrl}
        resumeUrl={settings?.resumeUrl}
        activeSection={activeSection}
        hiddenSections={sectionState.hidden}
      />

      <main>
        {!booted ? (
          <HomeSkeleton />
        ) : (
          sectionState.visible.map(function (key) {
            return <div key={key} className="contents">{sections[key]}</div>;
          })
        )}
      </main>

      <Footer settings={settings} hiddenSections={sectionState.hidden} />
    </>
  );
}
