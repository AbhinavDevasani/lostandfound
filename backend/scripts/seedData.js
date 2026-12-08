import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import User from '../models/User.js';
import ItemReport from '../models/ItemReport.js';
import Match from '../models/Match.js';
import Verification from '../models/Verification.js';
import Notification from '../models/Notification.js';
import AgentLog from '../models/AgentLog.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEMO_DIR = path.resolve(__dirname, '..', 'uploads', 'demo');

function ensureDemoImages() {
  if (!fs.existsSync(DEMO_DIR)) {
    fs.mkdirSync(DEMO_DIR, { recursive: true });
  }

  const svgs = {
    'wallet-lost.svg': `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="420" viewBox="0 0 600 420">
      <defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0f172a"/><stop offset="100%" stop-color="#1e293b"/></linearGradient></defs>
      <rect width="600" height="420" fill="url(#bg)"/>
      <rect x="140" y="105" width="320" height="200" rx="22" fill="#111827" stroke="#475569" stroke-width="4"/>
      <rect x="158" y="123" width="284" height="164" rx="14" fill="none" stroke="#64748b" stroke-dasharray="8 6" stroke-width="2"/>
      <rect x="355" y="182" width="115" height="46" rx="10" fill="#1f2937" stroke="#94a3b8" stroke-width="2"/>
      <circle cx="382" cy="205" r="9" fill="#cbd5e1"/>
      <text x="300" y="365" fill="#94a3b8" font-family="sans-serif" font-size="18" text-anchor="middle">Black Bifold Leather Wallet (Reference)</text>
    </svg>`,
    'wallet-found.svg': `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="420" viewBox="0 0 600 420">
      <defs><linearGradient id="bg2" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#172554"/><stop offset="100%" stop-color="#0f172a"/></linearGradient></defs>
      <rect width="600" height="420" fill="url(#bg2)"/>
      <rect x="145" y="110" width="310" height="195" rx="20" fill="#090d16" stroke="#3b82f6" stroke-width="3"/>
      <rect x="163" y="128" width="274" height="159" rx="12" fill="none" stroke="#475569" stroke-dasharray="6 5" stroke-width="2"/>
      <rect x="350" y="185" width="110" height="44" rx="8" fill="#1e293b" stroke="#cbd5e1" stroke-width="2"/>
      <circle cx="378" cy="207" r="8" fill="#e2e8f0"/>
      <text x="300" y="365" fill="#93c5fd" font-family="sans-serif" font-size="18" text-anchor="middle">Found Leather Wallet — Library Desk</text>
    </svg>`,
    'laptop-lost.svg': `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="420" viewBox="0 0 600 420">
      <rect width="600" height="420" fill="#0f172a"/>
      <rect x="120" y="80" width="360" height="220" rx="14" fill="#334155" stroke="#94a3b8" stroke-width="4"/>
      <rect x="136" y="96" width="328" height="188" rx="6" fill="#020617"/>
      <path d="M90 305 L510 305 L485 330 L115 330 Z" fill="#64748b"/>
      <text x="300" y="195" fill="#38bdf8" font-family="sans-serif" font-size="20" text-anchor="middle">MacBook Pro 14" (Space Grey)</text>
      <text x="300" y="375" fill="#94a3b8" font-family="sans-serif" font-size="17" text-anchor="middle">CS Block — Lost Device</text>
    </svg>`,
    'laptop-found.svg': `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="420" viewBox="0 0 600 420">
      <rect width="600" height="420" fill="#111827"/>
      <rect x="125" y="85" width="350" height="215" rx="14" fill="#475569" stroke="#cbd5e1" stroke-width="3"/>
      <rect x="140" y="100" width="320" height="185" rx="6" fill="#0f172a"/>
      <path d="M95 304 L505 304 L482 328 L118 328 Z" fill="#94a3b8"/>
      <text x="300" y="195" fill="#818cf8" font-family="sans-serif" font-size="19" text-anchor="middle">Found Laptop — CS Lab 302</text>
      <text x="300" y="375" fill="#93c5fd" font-family="sans-serif" font-size="17" text-anchor="middle">Turned in to Lab Supervisor</text>
    </svg>`,
    'bag-lost.svg': `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="420" viewBox="0 0 600 420">
      <rect width="600" height="420" fill="#0f172a"/>
      <path d="M245 95 C245 65 355 65 355 95" fill="none" stroke="#60a5fa" stroke-width="10"/>
      <rect x="185" y="95" width="230" height="235" rx="34" fill="#1d4ed8" stroke="#93c5fd" stroke-width="3"/>
      <rect x="215" y="195" width="170" height="105" rx="16" fill="#1e40af" stroke="#60a5fa" stroke-width="2"/>
      <text x="300" y="375" fill="#93c5fd" font-family="sans-serif" font-size="18" text-anchor="middle">Blue Canvas Backpack</text>
    </svg>`,
    'bag-found.svg': `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="420" viewBox="0 0 600 420">
      <rect width="600" height="420" fill="#0f172a"/>
      <path d="M250 100 C250 70 350 70 350 100" fill="none" stroke="#64748b" stroke-width="10"/>
      <rect x="195" y="100" width="210" height="225" rx="28" fill="#1e293b" stroke="#64748b" stroke-width="3"/>
      <rect x="220" y="210" width="160" height="85" rx="12" fill="#0f172a" stroke="#475569" stroke-width="2"/>
      <text x="300" y="375" fill="#cbd5e1" font-family="sans-serif" font-size="18" text-anchor="middle">Navy Nylon Daypack — Bus Stop</text>
    </svg>`,
    'id-card.svg': `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="420" viewBox="0 0 600 420">
      <rect width="600" height="420" fill="#0f172a"/>
      <rect x="135" y="110" width="330" height="200" rx="16" fill="#f8fafc" stroke="#38bdf8" stroke-width="4"/>
      <rect x="135" y="110" width="330" height="45" rx="12" fill="#1e3a8a"/>
      <rect x="160" y="175" width="75" height="90" rx="8" fill="#cbd5e1"/>
      <rect x="255" y="182" width="175" height="16" rx="4" fill="#64748b"/>
      <rect x="255" y="212" width="130" height="14" rx="4" fill="#94a3b8"/>
      <rect x="255" y="242" width="150" height="14" rx="4" fill="#cbd5e1"/>
      <text x="300" y="365" fill="#94a3b8" font-family="sans-serif" font-size="18" text-anchor="middle">Campus Student ID Card</text>
    </svg>`,
    'book-lost.svg': `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="420" viewBox="0 0 600 420">
      <rect width="600" height="420" fill="#0f172a"/>
      <rect x="190" y="75" width="220" height="260" rx="10" fill="#065f46" stroke="#34d399" stroke-width="3"/>
      <rect x="208" y="75" width="12" height="260" fill="#047857"/>
      <text x="310" y="175" fill="#ecfdf5" font-family="sans-serif" font-size="20" text-anchor="middle">Linear Algebra</text>
      <text x="310" y="205" fill="#a7f3d0" font-family="sans-serif" font-size="15" text-anchor="middle">5th Edition</text>
      <text x="300" y="380" fill="#94a3b8" font-family="sans-serif" font-size="17" text-anchor="middle">Hardcover Textbook</text>
    </svg>`,
    'book-found.svg': `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="420" viewBox="0 0 600 420">
      <rect width="600" height="420" fill="#0f172a"/>
      <rect x="190" y="75" width="220" height="260" rx="10" fill="#7c2d12" stroke="#fb923c" stroke-width="3"/>
      <rect x="208" y="75" width="12" height="260" fill="#9a3412"/>
      <text x="310" y="175" fill="#fff7ed" font-family="sans-serif" font-size="19" text-anchor="middle">Organic Chemistry</text>
      <text x="310" y="205" fill="#fed7aa" font-family="sans-serif" font-size="15" text-anchor="middle">Lab Manual</text>
      <text x="300" y="380" fill="#94a3b8" font-family="sans-serif" font-size="17" text-anchor="middle">Spiral Lab Manual</text>
    </svg>`,
  };

  for (const [filename, content] of Object.entries(svgs)) {
    const filePath = path.join(DEMO_DIR, filename);
    fs.writeFileSync(filePath, content, 'utf8');
  }
}

export async function seedDatabase({ clearExisting = false } = {}) {
  ensureDemoImages();

  if (clearExisting) {
    await Promise.all([
      User.deleteMany({}),
      ItemReport.deleteMany({}),
      Match.deleteMany({}),
      Verification.deleteMany({}),
      Notification.deleteMany({}),
      AgentLog.deleteMany({}),
    ]);
  }

  const existingUsers = await User.countDocuments();
  if (existingUsers > 0 && !clearExisting) {
    return { seeded: false, reason: 'Database already populated' };
  }

  // 1. Create Users (passwords hashed via User pre-save hook)
  const [alex, maya, admin] = await Promise.all([
    User.create({
      name: 'Alex Rivera',
      email: 'alex@campus.edu',
      password: 'Password123!',
      role: 'user',
      isVerified: true,
    }),
    User.create({
      name: 'Maya Lin',
      email: 'maya@campus.edu',
      password: 'Password123!',
      role: 'user',
      isVerified: true,
    }),
    User.create({
      name: 'Campus Security Admin',
      email: 'admin@campus.edu',
      password: 'AdminPassword123!',
      role: 'admin',
      isVerified: true,
    }),
  ]);

  const hoursAgo = (h) => new Date(Date.now() - h * 60 * 60 * 1000);

  // 2. Create 5 Lost Reports (Alex)
  const [lostWallet, lostLaptop, lostBag, lostId, lostBook] = await ItemReport.create([
    {
      userId: alex._id,
      reportType: 'lost',
      itemName: 'Black Leather Bifold Wallet',
      category: 'wallet',
      description: 'Slim black leather bifold wallet with silver clasp detail. Left on a study table near the quiet zone.',
      colour: 'Black',
      brand: 'Fossil',
      location: 'Central Library',
      timestamp: hoursAgo(18),
      images: [{ url: '/uploads/demo/wallet-lost.svg', mimeType: 'image/svg+xml' }],
      additionalCharacteristics: 'Slightly worn corners, metallic clasp on side',
      aiAnalysis: {
        object: 'bifold wallet',
        category: 'wallet',
        color: 'black',
        material: 'leather',
        brand: 'Fossil',
        features: ['bifold design', 'metallic side clasp', 'stitched edges'],
        uniqueVisualFeatures: ['subtle corner wear'],
        confidence: 0.94,
        summary: 'Black leather bifold wallet with metallic clasp.',
        source: 'seed-verified',
        analyzedAt: hoursAgo(17),
      },
      status: 'Handover Scheduled',
    },
    {
      userId: alex._id,
      reportType: 'lost',
      itemName: 'MacBook Pro 14" Laptop',
      category: 'electronics',
      description: 'Space Grey 14-inch MacBook Pro inside a dark sleeve. Possibly left in the lab after algorithms class.',
      colour: 'Space Grey',
      brand: 'Apple',
      location: 'Computer Science Block',
      timestamp: hoursAgo(10),
      images: [{ url: '/uploads/demo/laptop-lost.svg', mimeType: 'image/svg+xml' }],
      additionalCharacteristics: 'Has a small sticker on the underside and minor scuff near port',
      aiAnalysis: {
        object: 'laptop',
        category: 'electronics',
        color: 'space grey',
        material: 'aluminum',
        brand: 'Apple',
        features: ['14-inch aluminum chassis', 'dark keyboard', 'sleek bezel'],
        uniqueVisualFeatures: ['metallic finish'],
        confidence: 0.96,
        summary: 'Space Grey Apple MacBook Pro 14-inch laptop.',
        source: 'seed-verified',
        analyzedAt: hoursAgo(9),
      },
      status: 'Verification Pending',
    },
    {
      userId: alex._id,
      reportType: 'lost',
      itemName: 'Blue Canvas Backpack',
      category: 'bag',
      description: 'Royal blue canvas everyday backpack with front zippered pouch and padded laptop sleeve.',
      colour: 'Blue',
      brand: 'Herschel',
      location: 'Student Union Cafeteria',
      timestamp: hoursAgo(36),
      images: [{ url: '/uploads/demo/bag-lost.svg', mimeType: 'image/svg+xml' }],
      additionalCharacteristics: 'Front pocket zipper pull has a frayed cord',
      aiAnalysis: {
        object: 'backpack',
        category: 'bag',
        color: 'royal blue',
        material: 'canvas',
        brand: 'Herschel',
        features: ['front zippered pocket', 'top carry handle'],
        uniqueVisualFeatures: ['canvas texture'],
        confidence: 0.89,
        summary: 'Royal blue canvas backpack with front compartment.',
        source: 'seed-verified',
        analyzedAt: hoursAgo(35),
      },
      status: 'Admin Review',
    },
    {
      userId: alex._id,
      reportType: 'lost',
      itemName: 'University Student ID Card',
      category: 'id_card',
      description: 'Campus student identification card dropped near the main auditorium entrance.',
      colour: 'White and Navy',
      brand: 'Campus ID',
      location: 'Main Auditorium',
      timestamp: hoursAgo(50),
      images: [{ url: '/uploads/demo/id-card.svg', mimeType: 'image/svg+xml' }],
      additionalCharacteristics: 'Standard photo ID card',
      aiAnalysis: {
        object: 'identification card',
        category: 'id_card',
        color: 'white and navy',
        material: 'plastic',
        brand: 'Campus ID',
        features: ['header banner', 'photo slot', 'barcode strip'],
        uniqueVisualFeatures: [],
        confidence: 0.91,
        summary: 'White and navy plastic university identification card.',
        source: 'seed-verified',
        analyzedAt: hoursAgo(49),
      },
      status: 'Rejected',
    },
    {
      userId: alex._id,
      reportType: 'lost',
      itemName: 'Linear Algebra 5th Edition Textbook',
      category: 'books',
      description: 'Green hardcover Linear Algebra textbook with handwritten sticky notes on chapter 4.',
      colour: 'Green',
      brand: 'Pearson',
      location: 'Science & Chemistry Building',
      timestamp: hoursAgo(72),
      images: [{ url: '/uploads/demo/book-lost.svg', mimeType: 'image/svg+xml' }],
      additionalCharacteristics: 'Green cover with white title lettering',
      aiAnalysis: {
        object: 'hardcover textbook',
        category: 'books',
        color: 'green',
        material: 'paper/hardcover',
        brand: 'Pearson',
        features: ['hardcover binding', 'textbook format'],
        uniqueVisualFeatures: [],
        confidence: 0.9,
        summary: 'Green hardcover Linear Algebra textbook.',
        source: 'seed-verified',
        analyzedAt: hoursAgo(71),
      },
      status: 'Reported',
    },
  ]);

  // 3. Create 5 Found Reports (Maya)
  const [foundWallet, foundLaptop, foundBag, foundId, foundBook] = await ItemReport.create([
    {
      userId: maya._id,
      reportType: 'found',
      itemName: 'Black Leather Wallet',
      category: 'wallet',
      description: 'Found a black bifold leather wallet with a metal clasp on the 2nd floor quiet study desk.',
      colour: 'Black',
      brand: 'Fossil',
      location: 'Library 2nd Floor',
      timestamp: hoursAgo(15),
      images: [{ url: '/uploads/demo/wallet-found.svg', mimeType: 'image/svg+xml' }],
      additionalCharacteristics: 'Silver metal clasp on outer edge',
      privateIdentifyingDetails: 'Contains metro pass #4419, a silver locker key, and a BeanBrew coffee punch card with 4 stamps.',
      aiAnalysis: {
        object: 'bifold wallet',
        category: 'wallet',
        color: 'black',
        material: 'leather',
        brand: 'Fossil',
        features: ['bifold design', 'silver clasp'],
        uniqueVisualFeatures: ['minor edge wear'],
        confidence: 0.95,
        summary: 'Black leather bifold wallet with silver clasp.',
        source: 'seed-verified',
        analyzedAt: hoursAgo(14),
      },
      status: 'Handover Scheduled',
    },
    {
      userId: maya._id,
      reportType: 'found',
      itemName: 'Space Grey Laptop in Sleeve',
      category: 'electronics',
      description: 'Found a 14-inch grey aluminum laptop left plugged in at workstation 12 in CS Lab 302.',
      colour: 'Grey',
      brand: 'Apple',
      location: 'CS Lab 302',
      timestamp: hoursAgo(8),
      images: [{ url: '/uploads/demo/laptop-found.svg', mimeType: 'image/svg+xml' }],
      additionalCharacteristics: 'Left near lab workstation 12',
      privateIdentifyingDetails: 'Blue NASA sticker on bottom aluminum shell, small dent near left USB-C port, lockscreen photo of a golden retriever.',
      aiAnalysis: {
        object: 'laptop',
        category: 'electronics',
        color: 'grey',
        material: 'aluminum',
        brand: 'Apple',
        features: ['aluminum unibody', '14-inch form factor'],
        uniqueVisualFeatures: ['subtle bottom sticker'],
        confidence: 0.93,
        summary: 'Grey 14-inch Apple aluminum laptop.',
        source: 'seed-verified',
        analyzedAt: hoursAgo(7),
      },
      status: 'Verification Pending',
    },
    {
      userId: maya._id,
      reportType: 'found',
      itemName: 'Navy Nylon Daypack',
      category: 'bag',
      description: 'Dark navy nylon daypack found sitting near the bench at the North Gate bus stop.',
      colour: 'Navy',
      brand: 'Generic',
      location: 'Main Bus Stop & Parking',
      timestamp: hoursAgo(20),
      images: [{ url: '/uploads/demo/bag-found.svg', mimeType: 'image/svg+xml' }],
      additionalCharacteristics: 'Nylon fabric, smaller front pocket',
      privateIdentifyingDetails: 'Contains a yellow compact umbrella and a scientific calculator engraved with initials J.K.',
      aiAnalysis: {
        object: 'daypack',
        category: 'bag',
        color: 'navy',
        material: 'nylon',
        brand: 'unbranded',
        features: ['nylon shell', 'front pouch'],
        uniqueVisualFeatures: [],
        confidence: 0.87,
        summary: 'Dark navy nylon daypack.',
        source: 'seed-verified',
        analyzedAt: hoursAgo(19),
      },
      status: 'Admin Review',
    },
    {
      userId: maya._id,
      reportType: 'found',
      itemName: 'Campus Student ID Badge',
      category: 'id_card',
      description: 'Found a university student ID badge on the steps outside the Main Auditorium.',
      colour: 'White and Navy',
      brand: 'Campus ID',
      location: 'Main Auditorium',
      timestamp: hoursAgo(47),
      images: [{ url: '/uploads/demo/id-card.svg', mimeType: 'image/svg+xml' }],
      additionalCharacteristics: 'Found near auditorium south steps',
      privateIdentifyingDetails: 'ID number ends in 8821, Department of Mechanical Engineering, attached to a red lanyard.',
      aiAnalysis: {
        object: 'identification card',
        category: 'id_card',
        color: 'white and navy',
        material: 'plastic',
        brand: 'Campus ID',
        features: ['university banner', 'photo area'],
        uniqueVisualFeatures: [],
        confidence: 0.92,
        summary: 'University plastic identification card.',
        source: 'seed-verified',
        analyzedAt: hoursAgo(46),
      },
      status: 'Rejected',
    },
    {
      userId: maya._id,
      reportType: 'found',
      itemName: 'Organic Chemistry Lab Manual',
      category: 'books',
      description: 'Orange spiral-bound Organic Chemistry laboratory manual found near the gym lockers.',
      colour: 'Orange',
      brand: 'McGraw Hill',
      location: 'Sports Complex & Gym',
      timestamp: hoursAgo(25),
      images: [{ url: '/uploads/demo/book-found.svg', mimeType: 'image/svg+xml' }],
      additionalCharacteristics: 'Orange cover, lab notes inside',
      privateIdentifyingDetails: 'Name written on inside cover: Priya Nair, Lab Section B4.',
      aiAnalysis: {
        object: 'lab manual',
        category: 'books',
        color: 'orange',
        material: 'paper',
        brand: 'McGraw Hill',
        features: ['orange cover', 'manual binding'],
        uniqueVisualFeatures: [],
        confidence: 0.88,
        summary: 'Orange Organic Chemistry lab manual.',
        source: 'seed-verified',
        analyzedAt: hoursAgo(24),
      },
      status: 'Reported',
    },
  ]);

  // 4. Create Matches demonstrating Strong Match (Verified + Handover), Strong Match (Pending Verification), Weak Match (Admin Review), and Failed Verification!
  // Note: lostBook vs foundBook intentionally has NO Match record (non-match scenario!).
  const [matchWallet, matchLaptop, matchBag, matchId] = await Match.create([
    {
      lostItemId: lostWallet._id,
      foundItemId: foundWallet._id,
      overallScore: 93,
      imageScore: 92,
      descriptionScore: 90,
      characteristicScore: 96,
      locationScore: 96,
      timeScore: 100,
      matchExplanation:
        'Strong multi-signal alignment: both reports describe a black Fossil bifold leather wallet with a metallic side clasp, reported 3 hours apart within the Central Library academic zone.',
      keyMatchingFactors: [
        'Exact brand & material match (Fossil leather)',
        'Matching metallic clasp feature',
        'Same building zone (Central Library)',
        '3-hour chronological window',
      ],
      verificationStatus: 'Passed',
      status: 'Handover Scheduled',
      handover: {
        suggestedLocation: 'Central Library Front Desk',
        scheduledLocation: 'Central Library Front Desk',
        scheduledTime: new Date(Date.now() + 4 * 60 * 60 * 1000),
        claimantNotes: 'I can pick it up today at 4:00 PM with my student ID.',
        adminApproved: true,
        adminNotes: 'Verified ownership score 95%. Approved for front desk pickup.',
        claimantConfirmed: false,
        finderConfirmed: true,
      },
    },
    {
      lostItemId: lostLaptop._id,
      foundItemId: foundLaptop._id,
      overallScore: 88,
      imageScore: 86,
      descriptionScore: 88,
      characteristicScore: 90,
      locationScore: 92,
      timeScore: 96,
      matchExplanation:
        'High-confidence match for a 14-inch Space Grey Apple laptop located in the Engineering Wing within 2 hours of being reported lost. Ownership verification questions are awaiting claimant response.',
      keyMatchingFactors: [
        'Apple 14-inch aluminum laptop match',
        'CS Block & CS Lab 302 proximity (92%)',
        '2-hour post-loss discovery window',
      ],
      verificationStatus: 'Pending',
      status: 'Verification Pending',
      handover: {
        suggestedLocation: 'Engineering Block Reception Desk',
      },
    },
    {
      lostItemId: lostBag._id,
      foundItemId: foundBag._id,
      overallScore: 54,
      imageScore: 58,
      descriptionScore: 52,
      characteristicScore: 55,
      locationScore: 44,
      timeScore: 78,
      matchExplanation:
        'Weak-to-moderate match: both items are dark blue/navy bags, though material (canvas vs nylon), brand, and campus zones (Student Union vs North Gate) differ significantly. Routed for careful review.',
      keyMatchingFactors: [
        'Similar color family (Blue / Navy)',
        'Different material (Canvas vs Nylon)',
        'Low location proximity (44%)',
      ],
      verificationStatus: 'Admin Review',
      status: 'Admin Review',
      handover: {
        suggestedLocation: 'North Gate Campus Security Office',
      },
    },
    {
      lostItemId: lostId._id,
      foundItemId: foundId._id,
      overallScore: 76,
      imageScore: 80,
      descriptionScore: 72,
      characteristicScore: 75,
      locationScore: 100,
      timeScore: 96,
      matchExplanation:
        'High location and category similarity outside Main Auditorium, but claimant failed ownership verification against confidential ID card records.',
      keyMatchingFactors: [
        'Exact location match (Main Auditorium)',
        'Matching ID card format',
      ],
      verificationStatus: 'Failed',
      status: 'Rejected',
      handover: {
        suggestedLocation: 'Campus Security Office (Student Union Ground Floor)',
      },
    },
  ]);

  // 5. Create Verification Records
  await Verification.create([
    {
      matchId: matchWallet._id,
      claimantId: alex._id,
      questions: [
        { id: 'q1', question: 'What specific transit or campus card is inside the wallet?', focusArea: 'private_contents' },
        { id: 'q2', question: 'What type of key is tucked inside the side slot?', focusArea: 'unique_items' },
        { id: 'q3', question: 'Which loyalty card is inside and roughly how many stamps does it have?', focusArea: 'loyalty_card' },
      ],
      answers: [
        { questionId: 'q1', answer: 'My metro pass #4419' },
        { questionId: 'q2', answer: 'A silver locker key' },
        { questionId: 'q3', answer: 'BeanBrew coffee punch card with around 4 stamps' },
      ],
      evaluation: {
        score: 95,
        passed: true,
        needsAdminReview: false,
        confidenceLevel: 'High',
        summary: 'All three confidential identifying details matched accurately.',
        questionFeedback: [
          { questionId: 'q1', matched: true, reasoning: 'Exact metro pass reference matched.' },
          { questionId: 'q2', matched: true, reasoning: 'Key type and appearance matched.' },
          { questionId: 'q3', matched: true, reasoning: 'Cafe brand and stamp count aligned.' },
        ],
      },
      attempts: 1,
      status: 'Passed',
    },
    {
      matchId: matchLaptop._id,
      claimantId: alex._id,
      questions: [
        { id: 'q1', question: 'What sticker is attached to the underside of the laptop?', focusArea: 'unique_markings' },
        { id: 'q2', question: 'Can you describe any physical dent or scratch and where it is located?', focusArea: 'physical_damage' },
        { id: 'q3', question: 'What subject or image appears on the lockscreen wallpaper?', focusArea: 'device_screen' },
      ],
      answers: [],
      status: 'Pending',
    },
    {
      matchId: matchBag._id,
      claimantId: alex._id,
      questions: [
        { id: 'q1', question: 'What weather-related item was inside the main pocket?', focusArea: 'private_contents' },
        { id: 'q2', question: 'What electronic study tool is inside and what initials are engraved on it?', focusArea: 'engraving' },
        { id: 'q3', question: 'What color is the item inside the front pocket?', focusArea: 'color_detail' },
      ],
      answers: [
        { questionId: 'q1', answer: 'Maybe a water bottle or umbrella?' },
        { questionId: 'q2', answer: 'Not sure, maybe A.R. initials' },
        { questionId: 'q3', answer: 'Black' },
      ],
      evaluation: {
        score: 48,
        passed: false,
        needsAdminReview: true,
        confidenceLevel: 'Medium',
        summary: 'Ambiguous responses with mismatched initials; flagged for administrator review.',
        questionFeedback: [
          { questionId: 'q1', matched: true, reasoning: 'Mentioned umbrella among guesses.' },
          { questionId: 'q2', matched: false, reasoning: 'Initials did not match confidential record.' },
          { questionId: 'q3', matched: false, reasoning: 'Color did not match.' },
        ],
      },
      attempts: 1,
      status: 'Admin Review',
    },
    {
      matchId: matchId._id,
      claimantId: alex._id,
      questions: [
        { id: 'q1', question: 'What are the last 4 digits of the student ID number?', focusArea: 'id_digits' },
        { id: 'q2', question: 'Which academic department is printed on the front?', focusArea: 'department' },
        { id: 'q3', question: 'What color lanyard is attached to the badge?', focusArea: 'accessory' },
      ],
      answers: [
        { questionId: 'q1', answer: '1290' },
        { questionId: 'q2', answer: 'Computer Science' },
        { questionId: 'q3', answer: 'Blue lanyard' },
      ],
      evaluation: {
        score: 15,
        passed: false,
        needsAdminReview: false,
        confidenceLevel: 'Low',
        summary: 'Claimant answers contradicted the ID digits, department, and lanyard color on record.',
        questionFeedback: [
          { questionId: 'q1', matched: false, reasoning: 'Digits did not match.' },
          { questionId: 'q2', matched: false, reasoning: 'Department did not match.' },
          { questionId: 'q3', matched: false, reasoning: 'Lanyard color did not match.' },
        ],
      },
      attempts: 1,
      status: 'Failed',
    },
  ]);

  // 6. Notifications
  await Notification.create([
    {
      userId: alex._id,
      title: 'Handover Approved — Wallet Ready!',
      message: 'Your Black Leather Bifold Wallet passed verification (95%) and is approved for pickup at Central Library Front Desk.',
      type: 'recovery_update',
      relatedMatchId: matchWallet._id,
      relatedItemId: lostWallet._id,
      read: false,
    },
    {
      userId: alex._id,
      title: 'Potential Match Detected (88%)!',
      message: 'A Space Grey Laptop in Sleeve found in CS Lab 302 matches your lost MacBook Pro 14". Answer verification questions to claim it.',
      type: 'verification_request',
      relatedMatchId: matchLaptop._id,
      relatedItemId: lostLaptop._id,
      read: false,
    },
    {
      userId: alex._id,
      title: 'Case Flagged for Admin Review',
      message: 'Your Blue Canvas Backpack match (54%) showed partial overlap and was routed to Campus Security Admin Review.',
      type: 'verification_result',
      relatedMatchId: matchBag._id,
      relatedItemId: lostBag._id,
      read: true,
    },
    {
      userId: maya._id,
      title: 'Found Wallet Verified & Scheduled',
      message: 'The rightful owner of the Black Leather Wallet passed verification. Handover is scheduled at Central Library Front Desk.',
      type: 'recovery_update',
      relatedMatchId: matchWallet._id,
      relatedItemId: foundWallet._id,
      read: false,
    },
  ]);

  // 7. Agent Activity Logs
  await AgentLog.create([
    {
      agentName: 'Agent Orchestrator',
      task: 'Initiate multi-agent processing pipeline for new item report',
      inputReference: `ItemReport:${foundLaptop._id}`,
      outputSummary: 'Pipeline completed: Image Intelligence -> Matching (88%) -> Verification Questions -> User Alert',
      status: 'success',
      executionTime: 1840,
      createdAt: hoursAgo(8),
    },
    {
      agentName: 'Image Intelligence Agent',
      task: 'Analyze uploaded item images and extract structured visual attributes',
      inputReference: `ItemReport:${foundLaptop._id}`,
      outputSummary: 'Detected: laptop (grey, aluminum, Apple), confidence 93%.',
      status: 'success',
      executionTime: 920,
      createdAt: hoursAgo(8),
    },
    {
      agentName: 'Intelligent Matching Agent',
      task: 'Search category-filtered candidates and compute weighted match confidence',
      inputReference: `ItemReport:${foundLaptop._id}`,
      outputSummary: 'Evaluated 1 lost candidate in electronics. Match score: 88%.',
      status: 'success',
      executionTime: 610,
      createdAt: hoursAgo(8),
    },
    {
      agentName: 'Ownership Verification Agent',
      task: 'Generate confidential ownership verification questions',
      inputReference: `Match:${matchLaptop._id}`,
      outputSummary: 'Generated 3 verification questions from confidential finder details without leaking answers.',
      status: 'success',
      executionTime: 540,
      createdAt: hoursAgo(8),
    },
    {
      agentName: 'Notification Agent',
      task: 'Deliver real-time user notification(s)',
      inputReference: `User:${alex._id}`,
      outputSummary: 'Dispatched match & verification alert via Socket.IO.',
      status: 'success',
      executionTime: 45,
      createdAt: hoursAgo(8),
    },
    {
      agentName: 'Ownership Verification Agent',
      task: 'Evaluate claimant verification answers against confidential finder details',
      inputReference: `Match:${matchId._id}`,
      outputSummary: 'Verification evaluated: Failed (Score: 15%, Confidence: Low). Access blocked.',
      status: 'success',
      executionTime: 490,
      createdAt: hoursAgo(12),
    },
    {
      agentName: 'Recovery Coordination Agent',
      task: 'Coordinate safe handover location and schedule',
      inputReference: `Match:${matchWallet._id}`,
      outputSummary: 'Handover scheduled at Central Library Front Desk. Admin approval: Granted.',
      status: 'success',
      executionTime: 110,
      createdAt: hoursAgo(6),
    },
  ]);

  return {
    seeded: true,
    users: { alex: alex.email, maya: maya.email, admin: admin.email },
  };
}

export async function seedIfDatabaseEmpty() {
  const count = await User.countDocuments();
  if (count === 0) {
    const res = await seedDatabase({ clearExisting: false });
    console.log('[Seed] Auto-seeded demo data:', res);
  }
}
