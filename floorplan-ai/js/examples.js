/* Built-in example plan (works offline) and prompt chips. All sizes in mm. */
window.EXAMPLE_PLAN = {
  title: 'Studio apartment 6 × 5 m', width: 6000, height: 5000,
  rooms: [
    { id: 'main', name: 'Living / sleeping', x: 0, y: 0, w: 4200, h: 5000 },
    { id: 'bath', name: 'Bathroom', x: 4200, y: 0, w: 1800, h: 2200 },
    { id: 'kit', name: 'Kitchen', x: 4200, y: 2200, w: 1800, h: 2800 }
  ],
  doors: [
    { room: 'main', side: 'S', at: 2900, w: 900, hinge: 'left', swing: 'in' },
    { room: 'main', side: 'E', at: 1200, w: 800, hinge: 'left', swing: 'out' },
    { room: 'main', side: 'E', at: 2700, w: 900, hinge: 'left', swing: 'out' }
  ],
  windows: [
    { room: 'main', side: 'N', at: 1000, w: 1800 }, { room: 'main', side: 'W', at: 2500, w: 1500 }, { room: 'kit', side: 'E', at: 700, w: 1200 }
  ],
  furniture: [
    { room: 'main', type: 'bed', label: 'Double bed', x: 300, y: 300, w: 1600, h: 2000 },
    { room: 'main', type: 'wardrobe', label: 'Wardrobe', x: 3400, y: 200, w: 700, h: 1800 },
    { room: 'main', type: 'sofa', label: 'Sofa', x: 300, y: 3900, w: 2000, h: 800 },
    { room: 'bath', type: 'shower', label: 'Shower', x: 4350, y: 150, w: 900, h: 900 },
    { room: 'bath', type: 'wc', label: 'WC', x: 5300, y: 200, w: 400, h: 700 },
    { room: 'kit', type: 'counter', label: 'Counter', x: 5300, y: 2500, w: 600, h: 2300 },
    { room: 'kit', type: 'fridge', label: 'Fridge', x: 4350, y: 4300, w: 600, h: 600 }
  ]
};
window.PROMPTS = [
  'A studio apartment 6 x 5 m with a double bed, a kitchen counter along one wall, a shower room and a sofa by the window',
  'A single-storey house 12 x 9 m with three bedrooms, two bathrooms, an open kitchen with dining for 6 and a living room',
  'A small café 10 x 7 m with a serving counter, seating for 24, a storage room and one WC',
  'An open-plan office 14 x 8 m with 8 desks, a meeting room for 6, a pantry and a WC'
];
