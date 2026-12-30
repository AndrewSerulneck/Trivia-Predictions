import { openFaceKit, type FaceKit } from "@/lib/faceFilters/faceKit";
import type { FunnyFilterId } from "@/lib/faceFilters/filters";
import { applyShareVenue } from "@/lib/socialShare/shareVenue";
import { buildShareDesignSpec, type StoryShareSize } from "@/lib/socialShare/shareDesigns";
import { loadStoryImage, renderStoryImage, snapshotStorySource } from "@/lib/socialShare/storyCanvas";
import { buildStorySharePayload, prepareStorySharePayload } from "@/lib/socialShare/storyPayloads";

let kit: FaceKit | null = null;
const people = new Map<string, Awaited<ReturnType<FaceKit["find"]>>>();

/** One finished picture, drawn exactly as the share sheet draws it. Returns the picture's address and how many faces were found. */
const draw = async (photo: string, filter: FunnyFilterId, size: StoryShareSize, finalRank: number, mirrored = false) => {
  kit ??= await openFaceKit();
  const source = snapshotStorySource(await loadStoryImage(photo));
  if (!people.has(photo)) people.set(photo, await kit.find(source));
  await kit.prepare(filter);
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
