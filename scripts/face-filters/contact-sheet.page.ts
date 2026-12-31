import { openFaceKit, type FaceKit } from "@/lib/faceFilters/faceKit";
import { eyeSpan } from "@/lib/faceFilters/faceGeometry";
import { isFunnyFilter } from "@/lib/faceFilters/filters";
import type { SelfieLookId } from "@/lib/socialShare/selfieFilters";
import { applyShareVenue } from "@/lib/socialShare/shareVenue";
import { buildShareDesignSpec, type StoryShareSize } from "@/lib/socialShare/shareDesigns";
import { loadStoryImage, renderStoryImage, snapshotStorySource } from "@/lib/socialShare/storyCanvas";
import { buildStorySharePayload, prepareStorySharePayload } from "@/lib/socialShare/storyPayloads";

const BROWS = [105, 334, 66, 296, 107, 336, 63, 293, 70, 300, 52, 282, 53, 283, 65, 295, 46, 276, 55, 285];
let kit: FaceKit | null = null;
const people = new Map<string, Awaited<ReturnType<FaceKit["find"]>>>();

/** One finished picture, drawn exactly as the share sheet draws it. Returns the picture's address and how many faces were found. */
const draw = async (photo: string, filter: SelfieLookId, size: StoryShareSize, finalRank: number, mirrored = false) => {
  kit ??= await openFaceKit();
  const source = snapshotStorySource(await loadStoryImage(photo));
  if (!people.has(photo)) {
    const found = await kit.find(source);
    // The example faces are all at rest: "-brows" lifts the tracked eyebrows, to see what that sets off.
    if (photo.includes("-brows")) for (const face of found) for (const i of BROWS) face[i * 3 + 1] -= eyeSpan(face) * 0.12;
    people.set(photo, found);
  }
  if (isFunnyFilter(filter)) await kit.prepare(filter);
  const payload = buildStorySharePayload("live-trivia", { venueId: "v", userId: "u", username: "ace", finalRank, finalPoints: 120 });
  const story = prepareStorySharePayload(applyShareVenue(payload, { id: "v", name: "The Pour House", address: { street: "1010 Pacific St", locality: "Brooklyn, NY" }, instagram: "thepourhouse", show: { name: true, address: true, instagram: true } }), { size });
  const faces = people.get(photo)!;
  const blob = await renderStoryImage({ source, spec: buildShareDesignSpec(story, "selfie", size, { filter }), faceArtist: kit.stillArtist(faces), exportMirrored: mirrored, outputType: "image/jpeg", quality: 0.9 });
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let text = "";
  for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return { faces: faces.length, picture: btoa(text) };
};
Object.assign(window, { draw });
