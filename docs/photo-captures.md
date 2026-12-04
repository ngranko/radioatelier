# Photo captures

A photo capture adds an Object from a photo taken on the spot. The browser sends the photo and where it was taken; a Convex action asks a vision model for the title, category and tags; the result is a private Object pending review. Without the owner's OpenRouter key the photo becomes a draft the owner fills in by hand. The tap-map → "Добавить" flow is unaffected.

## Capture

`photoCapture/photoCaptureButton.svelte` is a camera chip at the bottom left of the map, shown only where the main pointer is coarse (`pointer-coarse:`), so phones and tablets get it and laptops don't. A touchscreen laptop doesn't get it either, because its main pointer is still the touchpad or mouse. On phones and tablets the chip opens the camera directly through `capture="environment"`; there is no gallery path. Desktop browsers ignore `capture`, so a 2-in-1 whose browser reports a coarse main pointer, such as one in tablet mode, gets the chip with a file picker instead, and a picked photo without EXIF GPS takes the device's current position.

`services/photoCapture/submitCapture.ts` then runs the capture:

1. **Resize.** The photo goes through the usual resizer first, so a broken photo fails before the map can ask for a tap.
2. **Location.** EXIF GPS first (`utils/image/exifGps.ts`, read from the original file because resizing re-encodes it without metadata). Then a fresh device fix (`requestCurrentPosition` in `services/map/geolocation.ts`): the chip only opens the camera, so the photo was taken where the phone is. Otherwise the map shows "Нажмите на карту, где сделано фото" and the next map tap places the photo; ✕ drops it.
3. **Send.** `sendCapture.ts` uploads the photo while `locations.getAddress` looks up the address, then calls `photoCaptures.create`. A failed lookup leaves the address empty. The chip spins until this finishes and a toast says "Фото отправлено на разбор".

If sending fails, the photo and its coordinates are stored in IndexedDB (`unsentCaptures.ts`, database `photoCaptures`, store `unsent`); a resend looks the address up again. The review page lists them as "Не загружено" with "Повторить" and ✕. Nothing retries them automatically.

## Analysis

`photoCaptures.create` checks that the caller uploaded the image and that no gallery or other capture holds it, and stores a `photoCaptures` row. With a key the row is `processing` (attempt 1) and `photoCaptureAnalysis.analyze` is scheduled; without one it is a `draft` and nothing is scheduled (see [Drafts](#drafts)). The chip never reuses an upload, but the mutation is public and accepts any image id, so the server can't rely on that. The gallery writer skips an image that another gallery already holds. Without the check, a photo already in a gallery, or sent to a second capture, would use up an analysis and then become an Object with no photo.

The action sends the photo inline to OpenRouter's chat completions endpoint with a strict JSON schema (`helpers/photoCaptures/`):

| Part     | Rule                                                                                                                                                                                                             |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Subject  | When the photo shows several objects, the one it is framed around; the answer covers it alone                                                                                                                    |
| Title    | The text on the object exactly as written: casing, language and alphabet kept, lines joined with a space. A short Russian noun phrase naming the object and what sets it apart only when the object has no text. |
| Category | One name from an enum of the categories not being deleted                                                                                                                                                        |
| Tags     | Names from an enum of the tags not being deleted; may be empty                                                                                                                                                   |
| Context  | The capture's address                                                                                                                                                                                            |

The photo download and the model call share one five-minute deadline, well inside Convex's ten-minute action limit, so a hung call still marks the capture failed instead of leaving it processing. Names are mapped back to ids; an unknown category fails the analysis and unknown tags are dropped. Success creates the Object through the writer with `isPublic: false`, `isPendingReview: true`, the photo as its only image, and the owner's visited flag set; Notion sync follows the owner's setting as for any create. The capture row is then deleted.

A failure marks the row `failed` with a reason code: `key_rejected`, `no_credits`, `model_failed`, `invalid_response` or `unexpected`. The first two are shown to the owner because only the owner can fix them. "Повторить" (`photoCaptures.retry`) is free and allowed up to three attempts in total. "Заполнить вручную" opens `/point?capture=<id>` with the photo, address and visited flag filled in; saving it removes the capture, since `objects.create` releases any capture of the owner's holding an attached image. ✕ (`photoCaptures.dismiss`) deletes the row and leaves the image to the daily sweep.

## Drafts

A draft is a capture with no analysis: the photo, its coordinates and the address, nothing else. It appears under "Ждут проверки" on the review page, above the pending Objects, with "Заполнить", which opens the same `/point?capture=<id>` form as "Заполнить вручную", and ✕. Drafts are not on the map, since an Object needs a name and a category the browser doesn't have yet. The send toast is the same as with a key: the location and address are still resolved.

## Pending review

`objects.isPendingReview` is mirrored on `markers`. Details and the marker list report it only to the owner, so nobody else sees the notice or the dot. The owner sees an amber dot on the marker, "Создано по фото — проверьте данные" with "Подтвердить" in details, a count on the "На проверке" menu item and a dot on the avatar.

Approval clears the flag on the Object and its marker. It happens through `objects.approve` (the details notice and the list's check button) or through any owner save of the edit form, which reports `wasApproved` back to the save action.

`/review` lists captures in progress, unsent photos, drafts and pending Objects (`pendingReview.list`), then the key section. `PhotoCaptureFeedback` follows the same live lists and toasts "Добавлено: «…»" for each new pending Object and "Не удалось распознать фото" for each new failure, because analyses finish after the browser has moved on.

## Keys

The archive has no OpenRouter key of its own: every analysis runs on its owner's key, connected on the review page. Without one, captures become [drafts](#drafts). `openRouterKeys.connect` checks it against OpenRouter's key endpoint and stores it in `userOpenRouterKeys`, which only internal functions read. `openRouterKeys.getStatus` tells the review page whether a key is connected; the page never shows the key itself.

The analysis reads the owner's key when it runs, not when the capture is created. A capture whose owner disconnected the key in the meantime becomes a draft. There is no hourly limit: the owner pays for each call, and a draft costs only storage.

See [Environment](environment.md#openrouter) for the model.
