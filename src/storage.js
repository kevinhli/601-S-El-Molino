// Each entry is a pin anchor and an editable suggestion, not a claim of capacity.
export const storage = {
  1:[
    ['Under the stairs',227,26,39,'Low double doors with a raised sill','Store bands, a rolled mat and towels here. Check the opening, inside depth and base support before adding weights. If the sill makes lifting awkward, keep weights by the bike.'],
    ['Coat closet',276,48,39,'Hanging rod and shelf','Save hanging room for coats. A folding bench could share this space if it fits under the rod and is designed to be stored that way.'],
    ['Pantry',332,36,124,'Narrow shelves by the kitchen','Use labeled bins for snacks, tea and spices. The next bay holds the water heater, so leave it clear.'],
    ['Laundry shelf',342,39,184,'Empty bay with hookups','Put laundry supplies on the wire shelf. Allow for hoses, dryer vent and access to the electrical panel before sizing a washer and dryer.'],
    ['Kitchen cabinets',452,48,12,'Cherry cabinets','Daily dishes near the sink. Serving platters, glasses and a tray for hosting on the dining side.'],
  ],
  2:[
    ['Walk-in closet',230,42,162,'Hanging rails and shelves','Divide the hanging bays by person. Use the middle shelves for folded clothes, shoes below and travel bags up high.'],
    ['Primary hall closet',226,43,58,'Mirrored doors and clothes rail','Coats, dress clothes and long garments on the rail. Store extra blankets above in labeled soft bags.'],
    ['Linen closet',358,46,32,'Shelves at the top of the stairs','Guest sheets and extra bath towels in easy reach. Use the upper shelves for spare bedding.'],
    ['Mirrored closet',395,44,160,'Second bedroom','Reserve an empty hanging section, a shelf and floor space for a suitcase. Keep spare bedding in a bag at the other end.'],
    ['Primary vanity',80,32,14,'Under-sink cabinet','Daily toiletries and hair tools in shallow trays. Keep space around the pipes.'],
    ['Guest vanity',406,32,15,'Cabinet and drawers','Guest toiletries, hand towels and spare tissue.'],
  ],
  3:[
    ['Front terrace',-43,33,50,'Estimated footprint','Try a compact café set against the hedge. Leave the route to the tiled steps open. Check whether this space is shared.'],
    ['Porch',92,55,34,'Front entry','Keep the landing clear. Store shoes and delivery boxes inside by the stairs.'],
    ['Rear landing',190,28,178,'Estimated footprint','A pair of pots at the closed end. Keep the slider and the stairs to parking clear.'],
  ],
  4:[
    ['Back cupboards',112,62,20,'Estimated shared garage layout','Put seasonal decorations, empty luggage and camping gear in labeled tubs. Confirm which cupboards are assigned to the unit.'],
    ['Side cupboards',10,43,96,'Estimated shared garage layout','Tools, pump and car supplies. Check depth and door swing before buying bins.'],
  ]
}
for(const level of Object.keys(storage)){
  storage[level]=storage[level].map(([title,x,y,z,caption,text],index)=>({key:level+'-'+index,title,x,y,z,caption,text}))
}

// Hidden equipment stays in the layout with its last position on the floor.
// The walkthrough shows both openings, but provides no interior measurements.
export const gymBay = {weights:storage[1][0],gymbench:storage[1][1]}
