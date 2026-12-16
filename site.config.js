// Everything a visitor reads that isn't a photo. Lines marked PLACEHOLDER are waiting on you.
export default {
  name: 'Ericsson',
  fullName: 'Ericsson Ansah-Antwi', // used in the copyright line
  title: 'Ericsson / Photographs',
  description: 'Photographs by Ericsson, hung on a drying line with the camera data of every print.', // PLACEHOLDER: your own one-liner
  bio: [
    // PLACEHOLDER: two or three sentences in your own voice.
    'I never really was the greatest painter or sketcher, but from the first Kindle Fire I had, I always loved taking photos and videos. I found out I still wasn\'t that good but that\'s the beauty of it. I then got a phone, and for a little bit I took photos with an iPhone 6s Plus, then an iPhone 13, and now an iPhone 17, Casio Exilim EX-Z80, Canon Sure Shot Telemax, Canon EOS Rebel T7, and most recently, a Sony a6300. I\'ve been taking photos for a while now, and I\'ve learned a lot about photography and how to take better photos. I\'ve also learned a lot about myself and how to express myself through photography. I always say, "Photography is wonderful because unlike painting or drawing, God has already laid out the beauty; I just need to capture it." I hope you enjoy my photos as much as I enjoy taking them.',
  ],
  // PLACEHOLDER: your portrait on the About page. Drop the file in public/ (e.g. public/portrait.jpg) and set
  // portrait: 'portrait.jpg'. While null, the page shows an empty placeholder frame.
  portrait: null,
  portraitAlt: 'Portrait of Ericsson Ansah-Antwi', // describe the photo once it's in
  contact: [
    { label: 'Email', value: 'ericsson@mit.edu', href: 'mailto:ericsson@mit.edu' },
    { label: 'Instagram', value: 'ericsson.zip', href: 'https://instagram.com/ericsson.zip' },
    { label: 'LinkedIn', value: 'en3a', href: 'https://www.linkedin.com/in/en3a' },
    { label: 'GitHub', value: 'the-ericsson', href: 'https://github.com/the-ericsson' },
  ],
  mainSite: null, // PLACEHOLDER: URL of your main site, shown as "Main site" in the nav when set
  // Optional names per roll, keyed "YYYY-MM". PLACEHOLDER: e.g. { '2026-11': 'First snow on the Charles' }
  rollNames: {},
  // Optional titles per file, keyed by file name. Falls back to the file's EXIF ImageDescription.
  titles: {},
  // Round GPS to 2 decimals (about 1 km) so a photo never pins your home. Set to false to hide location.
  gps: 2,
};
