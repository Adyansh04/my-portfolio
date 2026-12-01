// GENERATED 2026-09-03 from the pre-redesign components on branch main (verbatim). Edit by hand from here on.
export const site = {
  name: 'Adyansh Gupta',
  role: 'Robotics Engineer',
  metaTitle: 'Adyansh Gupta | Robotics Engineer',
  metaDescription: 'Robotics Engineer specializing in Perception, Navigation & Sensor Fusion for Autonomous Mobile Robots',
  headline: ['Perception, Navigation', '& AI'],
  tagline: "Robotics Engineer specializing in autonomous mobile robots, ROS2-based systems, and real-time sensor fusion for industrial automation and AGV/AMR platforms.",
  status: 'Status: Active',
  mission: "Transforming theoretical AI models into robust, real-world hardware deployments for Autonomous Mobile Robots in dynamic environments.",
  ctas: { projects: 'View Projects', contact: 'Contact Me' },
  socials: [
    { label: 'GitHub', href: 'https://github.com/Adyansh04', icon: 'Github' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/adyanshgupta/', icon: 'Linkedin' },
    { label: 'Email', href: 'mailto:gupta.adyansh@gmail.com', icon: 'Mail' },
  ],
  chat: {
    workerUrl: "https://portfolio-chat.gupta-adyansh.workers.dev/",
    greeting: "Hi! I'm Adyansh's AI assistant. Ask me anything about his experience, skills, projects, or background!",
    placeholder: "Ask about Adyansh's experience, skills, projects...",
    waiting: 'Waiting for response...',
    path: '~/adyansh/ai-assistant',
    online: 'ONLINE',
  },
  sections: {
    profile: { title: 'Profile', subtitle: 'Background & Expertise', education: 'Education', techStack: 'Tech Stack' },
    experience: { title: 'Professional Journey' },
    projects: {
      eyebrow: 'RESEARCH & PROJECTS',
      title: 'Engineering the Future',
      // the four families, named as on the GitHub profile; `short` is for the jump bar
      groups: {
        stacks: { label: 'Robot autonomy stacks', short: 'Autonomy stacks' },
        perception: { label: 'Perception, world models & AI agents', short: 'Perception & agents' },
        mobile: { label: 'Mobile robots & drones', short: 'Mobile & drones' },
        tooling: { label: 'Game AI & developer tooling', short: 'Game AI & tooling' },
      },
    },
    hackathons: { eyebrow: 'HACKATHONS & ACHIEVEMENTS', title: 'Built to Win' },
    credentials: { eyebrow: 'Credentials Registry', title: 'Publications, Patents & Certifications' },
    contact: { eyebrow: 'ESTABLISH_CONNECTION', title: 'Get In Touch', welcome: 'Welcome! Initializing contact protocols...' },
  },
} as const;
