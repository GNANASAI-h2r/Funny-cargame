// ─────────────────────────────────────────────────────────────
//  CHARACTERS  ✏️  Edit this file to change names or photos.
//  • Photos live in  public/characters/  (square JPG/PNG, 256×256 is plenty)
//  • `id` must be unique.  `image` is the path inside /public.
//  • `ref` = number on the face reference sheet (for your records only).
//  Ordinary characters have NO special ability (abilities are picked before a race).
// ─────────────────────────────────────────────────────────────

export const CHARACTERS = [
  { id: 'ankit', name: 'Ankit', image: 'characters/ankit.jpg', ref: 1 },
  { id: 'sumith', name: 'Sumith', image: 'characters/sumith.jpg', ref: 2 },
  { id: 'raja', name: 'Raja', image: 'characters/raja.jpg', ref: 3 },
  { id: 'ramu', name: 'Ramu', image: 'characters/ramu.jpg', ref: 4 },
  { id: 'akshay', name: 'Akshay', image: 'characters/akshay.jpg', ref: 5 },
  { id: 'shivsairam', name: 'Shivsairam', image: 'characters/shivsairam.jpg', ref: 6 },
  { id: 'aravind', name: 'Aravind', image: 'characters/aravind.jpg', ref: 7 },
  { id: 'lowkick', name: 'Lowkick', image: 'characters/lowkick.jpg', ref: 8 },
  { id: 'harish', name: 'Harish', image: 'characters/harish.jpg', ref: 9 },
  { id: 'peersingh', name: 'Peersingh', image: 'characters/peersingh.jpg', ref: 10 },
  { id: 'riyaz', name: 'Riyaz', image: 'characters/riyaz.jpg', ref: 11 },
  { id: 'shanthosh', name: 'Shanthosh', image: 'characters/shanthosh.jpg', ref: 12 },
  { id: 'bharath', name: 'Bharath', image: 'characters/bharath.jpg', ref: 13 },
  { id: 'gnanasai', name: 'Gnanasai', image: 'characters/gnanasai.jpg', ref: 14 },
  { id: 'praneeth', name: 'Praneeth', image: 'characters/praneeth.jpg', ref: 15 },
  { id: 'reihan', name: 'Reihan', image: 'characters/reihan.jpg', ref: 16 },
  { id: 'srikar', name: 'Srikar', image: 'characters/srikar.jpg', ref: 17 },
  { id: 'vinod', name: 'Vinod', image: 'characters/vinod.jpg', ref: 18 },
  { id: 'shivraj', name: 'Shivraj', image: 'characters/shivraj.jpg', ref: 19 },
  { id: 'rehan', name: 'Rehan', image: 'characters/rehan.jpg', ref: 21 },
  { id: 'saikiran', name: 'Saikiran', image: 'characters/saikiran.jpg', ref: 26 },
  { id: 'muzamil', name: 'Muzamil', image: 'characters/muzamil.jpg', ref: 27 },
  { id: 'emanuel', name: 'Emanuel', image: 'characters/emanuel.jpg', ref: 28 },
  { id: 'chakradar', name: 'Chakradar', image: 'characters/chakradar.jpg', ref: 29 },
  { id: 'sadeed', name: 'Sadeed', image: 'characters/sadeed.jpg', ref: 30 },
  { id: 'kowshik', name: 'Kowshik', image: 'characters/kowshik.jpg', ref: 31 },
  { id: 'sathwik', name: 'Sathwik', image: 'characters/sathwik.jpg', ref: 32 },
  { id: 'sricharan', name: 'Sricharan', image: 'characters/sricharan.jpg', ref: 34 },
  { id: 'karthik-varma', name: 'Karthik Varma', image: 'characters/karthik-varma.jpg', ref: 36 },
  { id: 'adityavarma', name: 'Adityavarma', image: 'characters/adityavarma.jpg', ref: 37 },
  { id: 'saiakhill', name: 'Saiakhill', image: 'characters/saiakhill.jpg', ref: 40 },
  { id: 'shreyank', name: 'Shreyank', image: 'characters/shreyank.jpg', ref: 42 },
  { id: 'srividh', name: 'Srividh', image: 'characters/srividh.jpg', ref: 43 },
  { id: 'yeshyanthm', name: 'Yeshyanthm', image: 'characters/yeshyanthm.jpg', ref: 45 },
];

// ⭐ SPECIAL CHARACTERS – each one owns a special ability (see src/abilities/abilities.js).
// They appear as AI rivals with their powers, and can also be picked as your racer.
export const SPECIAL_CHARACTERS = [
  { id: 'bhargav', name: 'Bhargav', image: 'characters/special/bhargav.jpg', special: true, abilityId: 'tech' },
  { id: 'madhubabu', name: 'Madhubabu', image: 'characters/special/madhubabu.jpg', special: true, abilityId: 'hack' },
  { id: 'prabhakar', name: 'Prabhakar', image: 'characters/special/prabhakar.jpg', special: true, abilityId: 'chem' },
  { id: 'srinivas', name: 'Srinivas', image: 'characters/special/srinivas.jpg', special: true, abilityId: 'elec' },
];
