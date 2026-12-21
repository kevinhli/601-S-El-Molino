# El Molino

[Open the 3D home planner](https://kevinhli.github.io/601-S-El-Molino/)

You can also [download the standalone HTML](https://github.com/kevinhli/601-S-El-Molino/raw/refs/heads/main/docs/index.html) and open it with a WebGL 2 browser. The model, catalog previews, icons and fonts are embedded.

## Try a layout

- **Hosting** faces the HÄRLANDA toward the fireplace and a TV on the adjacent wall. A low side table keeps the window view open. The main table seats six, with a breakfast table for two in the kitchen. Open the sleeper and choose **Move coffee table aside** to tuck it by the chaise. Upstairs, the primary bedroom has a queen bed and bench, the loft has two workstations, and the second bedroom is a gym.
- **Overnight guests** puts a full bed in the second bedroom, moves the gym into the loft and separates the desks.
- **Guest room + downstairs gym** keeps both desks upstairs and puts the bike and workout bench opposite the stair cupboards. Six chairs fit snugly around the kitchen table. The 56″ × 79″ full bed frame and shelf behind the headboard leave about 30″ of access along the mirrored closet.
- **Twin guest room + gym** opens upstairs. The 42″ × 81″ twin frame makes space for a slim nightstand and leaves 36″ along the closet. Select the guest bed in any unmodified guest setup to switch between the full and twin arrangements without changing the rest of the home.
- **Empty home** keeps the architecture and built-ins. Add pieces at your own dimensions.

Choose a starter under **Layouts**. You can undo a switch or save a named copy first. Use the floor menu to visit both floors, the front and back outdoor areas, and the garage. **Storage** opens numbered locations with editable suggestions. The laundry note can place a sample washer and dryer together.

### Compare living rooms

On the first floor, choose **Compare** (the two arrows) or **Layouts → Compare living room layouts**. Preview the TV beside the fireplace, the sofa angled toward a mantel TV, the TV on the long wall, a window-facing lounge or the chaise on the dining side. Tap **Your current layout** to compare. **Apply layout** rearranges the front seating group, closes the sleeper and adds missing starter pieces. Other rooms and storage notes stay in place. **Cancel** leaves the draft untouched.

Select the wall TV to try the mantel separately. In the model, the 65″ screen center rises from 44″ to 70″. Measure the short wall, check the actual mantel height and consult the instructions for your TV and fireplace. [Samsung cautions against mounting over a fireplace](https://www.samsung.com/us/support/answer/ANS10006945/) because of heat and viewing height. The model assumes the fireplace is off. Before using it, follow the [U.S. Fire Administration’s clearance guidance](https://www.usfa.fema.gov/prevention/home-fires/prevent-fires/heating/) and the fireplace instructions.

### Put away workout equipment

In **Guest room + downstairs gym**, select the Peloton or open **Storage**. Take out the weights, pull the bench out for a workout or park it by the wall. Stored equipment retains its floor position in saved layouts. The low double doors have a raised sill. Check access, depth and base support before storing a heavy set. The coat closet preview assumes a bench that folds and fits below the hanging rod. Neither cupboard has been measured. The downstairs bike layout allows [Peloton’s suggested 24″ on each side](https://www.onepeloton.com/bike-redesign). Verify space on site, including headroom.

## Controls

| Action | How |
| --- | --- |
| Add | Click a catalog preview or drag it onto the model |
| Select | Click a piece or select it in **On floor** |
| Move | Drag or use arrows to nudge by 1 inch, Shift for 12 inches |
| Rotate | Press R or Shift R for 45° turns, or enter an angle |
| Customize | Edit dimensions, color and elevation. Expand **Placement & floor** to set coordinates or change floors |
| Mount | Switch a TV to a wall mount, then drag along a wall. Alt bypasses automatic snapping |
| Orbit or pan | Drag empty space to orbit in 3D. Right-drag to pan or use the hand tool |
| Zoom | Scroll, pinch or use + and −. Press 0 to reset |
| Measure | Press M and pick two points on the floor. Use the overhead view for precision |
| Room dimensions | Press L or use the tag icon |
| Duplicate or remove | Ctrl/⌘ D or Delete |
| Undo and redo | Ctrl/⌘ Z and Ctrl/⌘ Shift Z |
| Help | Press ? for controls and model assumptions |

The browser saves the current layout and named copies in local storage. The site has no accounts, analytics or sync. **Export → Export layout** saves a JSON backup containing all four areas and their storage notes. Use **Export → Import layout** to move it to another device, browser or offline copy. **Save view as PNG** captures the model without editor controls.

## Scale and assumptions

The supplied floor plan provides room dimensions. The interior walkthrough informed details including the runner on the stairs, coat and linen closets, pantry, laundry hookups and bathroom fixtures. The [listing](https://www.redfin.com/CA/Pasadena/601-S-El-Molino-Ave-91106/home/7189268) helped establish finishes, outdoor spaces and garage storage. The reference photos and walkthrough are excluded from this repository.

The plan uses a fixed shell in inches. Ceiling height is estimated at 8 feet. Wall positions, openings, fixture depths, outdoor boundaries and garage dimensions are approximate. Front and rear outdoor spaces are displayed side by side. Confirm assigned areas and available storage on site. Orange warnings check approximate overlaps. Allow extra space for walkways, doors, chairs, appliance connections and workout equipment.

The [IKEA HÄRLANDA guide, page 3](https://www.ikea.com/us/en/files/pdf/c3/90/c3902ea7/harlanda_june_2022_np.pdf#page=3) lists the light-green sleeper with chaise at 115″ wide, 64⅜″ deep at the chaise and 95⅝″ open. The [Peloton Original Bike](https://www.onepeloton.com/bike-redesign) uses its overall 23″ × 59″ × 53″ size. Furniture models are original approximations. Enter actual outer dimensions including arms, frames and overhangs before relying on fit.

## Development

Use Node.js 22.12+ or 24. Run `npm ci` then `npm run dev`. Changes to the furniture geometry or default colors can be reflected in the preview images with `npm run thumbnails`. The thumbnail and browser test scripts use locally installed Chrome.

Run `npm test`, `npm run build` and `npm run check`. The browser checks open the offline build in clean desktop and mobile contexts.

GitHub Pages serves the committed `docs/index.html` from the `main` branch, folder `/docs`. Rebuild and commit that file with any source changes. This uses the [GitHub Pages branch deployment option](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

Built with Three.js, Lucide and DM Sans. Third-party license notices are included in the standalone HTML.
