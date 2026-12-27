import type { Category } from "@/data/catalog";

/**
 * General pre-purchase checks by machine type. Plain inspection advice, not claims about any model;
 * model-specific items come from the research page and the buyer's checklist entries.
 */
export const GENERAL_CHECKS: Record<Category, string[]> = {
  snowmobile: [
    "Run the VIN through the manufacturer's recall lookup and ask the dealer for the service records.",
    "Look over the tunnel, chassis and bulkhead for cracks, bends or fresh welds.",
    "Check the track for missing or torn lugs, exposed rods and loose clips; check the hyfax/slides for wear.",
    "Inspect the skis, carbides and spindles; look for bent tie rods.",
    "Start it cold. Listen for knocks, and check it idles and reaches full temperature normally.",
    "Check the drive belt and clutches for glazing, cracks or uneven wear.",
    "Confirm the electric start, reverse, lights and gauges work, if fitted.",
  ],
  atv: [
    "Run the VIN through the manufacturer's recall lookup and ask the dealer for the service records.",
    "Check the frame and A-arms for cracks, bends or welds, and look under the skid plates.",
    "Rock each wheel to check bearings, ball joints and tie rod ends for play.",
    "Check CV boots for splits and grease; check the oil for milkiness (water in the engine).",
    "Start it cold, test 2WD/4WD and the differential lock, and confirm the winch works if fitted.",
    "Check the brakes, throttle return and steering (and power steering, if fitted) through full lock.",
    "Look at the hour meter and tires: unusually low hours with worn tires is worth asking about.",
  ],
  sxs: [
    "Run the VIN through the manufacturer's recall lookup and ask the dealer for the service records.",
    "Check the frame, roll cage (ROPS) and suspension mounts for cracks, bends or welds.",
    "Rock each wheel to check bearings, ball joints and tie rods; check CV boots and axles.",
    "Check the drive belt and clutch for wear; ask when the belt was last changed.",
    "Start it cold, test 2WD/4WD and differential modes, and check it doesn't overheat on a test drive.",
    "Check the seat belts, doors, nets and roof for damage; confirm the winch and lights work if fitted.",
    "Check the dump bed or cargo box lift and latch, if equipped.",
  ],
  motorcycle: [
    "Run the VIN through the manufacturer's recall lookup and ask the dealer for the service records.",
    "Look for crash damage: bent bars, levers, pegs or forks, and scuffed cases.",
    "Check the chain and sprockets (or belt) for wear, and the tires for age and tread.",
    "Check the fork seals for oil and the brakes for pad and rotor wear.",
    "Start it cold, listen for rattles, and confirm all lights, switches and gauges work.",
    "Check the frame and subframe for cracks or repairs.",
  ],
};

export const CHECKLIST_DISCLAIMER =
  "This checklist is for information only. It isn't an inspection, Roost hasn't inspected any listed unit, and it doesn't mean a unit has or doesn't have any of these problems. Have a qualified technician inspect the machine and check open recalls by VIN before you buy.";
