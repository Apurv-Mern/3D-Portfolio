// ---------------------------------------------------------------------------
//  All portfolio content lives here. Edit this file to update the game.
//  Links left as '' are hidden automatically in the UI.
// ---------------------------------------------------------------------------

export const profile = {
  name: 'Apurv Gupta',
  role: 'Full Stack Developer',
  stack: 'MERN · React · Node.js',
  location: 'Alwar, Rajasthan, India',
  summary:
    'Full stack developer who designs, builds and ships web applications end to end — ' +
    'from React interfaces to Node.js/Express APIs and MongoDB schemas. ' +
    'Building production software professionally since 2021.',
  phone: '+91-9057618569',
  email: 'apurvg22@gmail.com',
  // TODO: put your real profile URLs here
  linkedin: '',
  github: '',
  // Drop your resume PDF into /public as resume.pdf and set this to '/resume.pdf'
  resumeUrl: '',
};

export const education = [
  {
    school: 'Modern Institute of Technology and Research Centre',
    degree: 'B.Tech — Computer Science',
    period: 'Jul 2018 – Jun 2022',
    place: 'Alwar, India',
  },
  {
    school: 'Happy Public School',
    degree: 'CBSE — Science (Senior Secondary)',
    period: 'Apr 2016 – May 2018',
    place: 'Alwar, India',
  },
];

export const skills = {
  Languages: ['C++', 'JavaScript'],
  'Frontend': ['React', 'Redux', 'Tailwind CSS', 'Material UI', 'Bootstrap'],
  'Backend & Data': ['Node.js', 'Express', 'MongoDB', 'Firebase', 'Swagger API'],
  'Tools': ['Git', 'GitHub', 'VS Code'],
};

// Shown as knock-able cubes in the Skills zone (label + brand-ish colour)
export const skillCubes = [
  { label: 'React', color: '#61dafb', text: '#0b2a33' },
  { label: 'Redux', color: '#764abc', text: '#ffffff' },
  { label: 'Node.js', color: '#5fa04e', text: '#ffffff' },
  { label: 'Express', color: '#2b2b2b', text: '#ffffff' },
  { label: 'MongoDB', color: '#47a248', text: '#ffffff' },
  { label: 'Firebase', color: '#ffca28', text: '#3a2a00' },
  { label: 'Swagger', color: '#85ea2d', text: '#173300' },
  { label: 'Git', color: '#f05032', text: '#ffffff' },
  { label: 'GitHub', color: '#24292e', text: '#ffffff' },
  { label: 'Tailwind', color: '#38bdf8', text: '#062a3a' },
  { label: 'MUI', color: '#007fff', text: '#ffffff' },
  { label: 'Bootstrap', color: '#7952b3', text: '#ffffff' },
  { label: 'C++', color: '#00599c', text: '#ffffff' },
  { label: 'JavaScript', color: '#f7df1e', text: '#2b2600' },
  { label: 'VS Code', color: '#007acc', text: '#ffffff' },
];

// Ordered oldest -> newest (towers grow taller along the career path)
export const experience = [
  {
    id: 'itsforyou',
    company: 'ITSFORYOU',
    role: 'Full Stack Developer',
    period: 'Sep 2021 – Dec 2021',
    place: 'Noida, India',
    color: '#f59e0b',
    points: [
      'Implemented and extended application modules across the stack.',
      'Shipped software changes precisely to design specifications.',
      'Adopted modern development tools, techniques and workflows.',
      'Analysed requirements and designed new systems and features.',
    ],
  },
  {
    id: 'websenor',
    company: 'Websenor',
    role: 'Jr. Software Developer',
    period: 'Apr 2022 – Jul 2022',
    place: 'Udaipur, India',
    color: '#10b981',
    points: [
      'Built cross-browser compatible websites that lifted conversion rate by 70%.',
      'Designed and refined layouts to meet usability and performance goals.',
      'Worked with senior developers to test features and functionality.',
    ],
  },
  {
    id: 'dotsquares',
    company: 'Dotsquares',
    role: 'Associate Programmer',
    period: 'Nov 2022 – Present',
    place: 'Jaipur, India',
    color: '#6366f1',
    points: [
      'Design, code and deploy web applications across frontend and backend.',
      'Model database schemas, tables and queries to support product requirements.',
      'Collaborate with cross-functional teams of designers and developers.',
    ],
  },
];

export const projects = [
  {
    id: 'memories',
    title: 'Memories App',
    date: 'Feb 2022',
    color: '#ec4899',
    description:
      'A social memories platform where thousands of people share their favourite moments ' +
      'as photos with descriptions, likes and tags.',
    stack: ['React', 'Redux', 'Node.js', 'Express', 'MongoDB', 'Tailwind CSS', 'Material UI'],
    // TODO: add links
    links: { live: '', source: '' },
  },
  {
    id: 'reservation',
    title: 'Reservation App',
    date: 'Oct 2022',
    color: '#14b8a6',
    description:
      'A full-blown room reservation system where thousands of people book rooms ' +
      'based on real-time date availability.',
    stack: ['React', 'Node.js', 'Express', 'MongoDB', 'Tailwind CSS'],
    // TODO: add links
    links: { live: '', frontend: '', backend: '' },
  },
];

export const certifications = [
  { title: 'MERN Stack Development', url: '' },
  { title: 'Pro Backend Development', url: '' },
  { title: 'TripleByte Certified', url: '' },
];

export const extracurricular = [
  {
    org: 'iNeuron',
    role: 'Backend Developer',
    period: 'Sep 2022',
    place: 'Jaipur',
    points: ['Built the backend of an e-commerce application.', 'Awarded a participation certificate.'],
    url: '',
  },
];
