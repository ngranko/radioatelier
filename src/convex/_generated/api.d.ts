/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as agentSeed from "../agentSeed.js";
import type * as categories from "../categories.js";
import type * as crons from "../crons.js";
import type * as helpers_agentSamples from "../helpers/agentSamples.js";
import type * as helpers_clerkWebhook from "../helpers/clerkWebhook.js";
import type * as helpers_geocode from "../helpers/geocode.js";
import type * as helpers_googleQuota from "../helpers/googleQuota.js";
import type * as helpers_imageStorage from "../helpers/imageStorage.js";
import type * as helpers_importHelpers from "../helpers/importHelpers.js";
import type * as helpers_mockIndexRange from "../helpers/mockIndexRange.js";
import type * as helpers_objectAggregate from "../helpers/objectAggregate.js";
import type * as helpers_objectDetails from "../helpers/objectDetails.js";
import type * as helpers_objectHelpers from "../helpers/objectHelpers.js";
import type * as helpers_objectImages from "../helpers/objectImages.js";
import type * as helpers_objectPersonalState from "../helpers/objectPersonalState.js";
import type * as helpers_objectReader from "../helpers/objectReader.js";
import type * as helpers_objectRecordPatch from "../helpers/objectRecordPatch.js";
import type * as helpers_objectTaxonomy from "../helpers/objectTaxonomy.js";
import type * as helpers_objectWriter from "../helpers/objectWriter.js";
import type * as helpers_photoCaptures_analysisContext from "../helpers/photoCaptures/analysisContext.js";
import type * as helpers_photoCaptures_analysisPrompt from "../helpers/photoCaptures/analysisPrompt.js";
import type * as helpers_photoCaptures_analyzePhoto from "../helpers/photoCaptures/analyzePhoto.js";
import type * as helpers_photoCaptures_captureObject from "../helpers/photoCaptures/captureObject.js";
import type * as helpers_photoCaptures_openRouter from "../helpers/photoCaptures/openRouter.js";
import type * as helpers_photoCaptures_releaseCaptures from "../helpers/photoCaptures/releaseCaptures.js";
import type * as helpers_photoCaptures_userKeys from "../helpers/photoCaptures/userKeys.js";
import type * as helpers_taxonomyEditor from "../helpers/taxonomyEditor.js";
import type * as helpers_taxonomyFanout from "../helpers/taxonomyFanout.js";
import type * as helpers_taxonomyGuards from "../helpers/taxonomyGuards.js";
import type * as helpers_taxonomyNames from "../helpers/taxonomyNames.js";
import type * as http from "../http.js";
import type * as images from "../images.js";
import type * as imports from "../imports.js";
import type * as locations from "../locations.js";
import type * as markers from "../markers.js";
import type * as migrations from "../migrations.js";
import type * as notion_client from "../notion/client.js";
import type * as notion_config from "../notion/config.js";
import type * as notion_fields from "../notion/fields.js";
import type * as notion_types from "../notion/types.js";
import type * as notion_webhooks from "../notion/webhooks.js";
import type * as notionSync_discrepancyReport from "../notionSync/discrepancyReport.js";
import type * as notionSync_discrepancyReportTypes from "../notionSync/discrepancyReportTypes.js";
import type * as notionSync_identity from "../notionSync/identity.js";
import type * as notionSync_inbound from "../notionSync/inbound.js";
import type * as notionSync_inboundDecision from "../notionSync/inboundDecision.js";
import type * as notionSync_objectWriterAdapter from "../notionSync/objectWriterAdapter.js";
import type * as notionSync_outbound from "../notionSync/outbound.js";
import type * as notionSync_reconcile from "../notionSync/reconcile.js";
import type * as notionSync_snapshot from "../notionSync/snapshot.js";
import type * as notionSync_snapshotExtras from "../notionSync/snapshotExtras.js";
import type * as notionSync_state from "../notionSync/state.js";
import type * as notionSync_types from "../notionSync/types.js";
import type * as objectPersonal from "../objectPersonal.js";
import type * as objects from "../objects.js";
import type * as objectsSync from "../objectsSync.js";
import type * as openRouterKeys from "../openRouterKeys.js";
import type * as pendingReview from "../pendingReview.js";
import type * as photoCaptureAnalysis from "../photoCaptureAnalysis.js";
import type * as photoCaptures from "../photoCaptures.js";
import type * as privateTags from "../privateTags.js";
import type * as search from "../search.js";
import type * as search_googlePlaces from "../search/googlePlaces.js";
import type * as sharedValidators from "../sharedValidators.js";
import type * as storage from "../storage.js";
import type * as tags from "../tags.js";
import type * as taxonomies from "../taxonomies.js";
import type * as taxonomyRewrites from "../taxonomyRewrites.js";
import type * as typesense from "../typesense.js";
import type * as typesense_client from "../typesense/client.js";
import type * as typesense_objects from "../typesense/objects.js";
import type * as users from "../users.js";
import type * as utils_googleAddress from "../utils/googleAddress.js";
import type * as utils_visitedChunks from "../utils/visitedChunks.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  agentSeed: typeof agentSeed;
  categories: typeof categories;
  crons: typeof crons;
  "helpers/agentSamples": typeof helpers_agentSamples;
  "helpers/clerkWebhook": typeof helpers_clerkWebhook;
  "helpers/geocode": typeof helpers_geocode;
  "helpers/googleQuota": typeof helpers_googleQuota;
  "helpers/imageStorage": typeof helpers_imageStorage;
  "helpers/importHelpers": typeof helpers_importHelpers;
  "helpers/mockIndexRange": typeof helpers_mockIndexRange;
  "helpers/objectAggregate": typeof helpers_objectAggregate;
  "helpers/objectDetails": typeof helpers_objectDetails;
  "helpers/objectHelpers": typeof helpers_objectHelpers;
  "helpers/objectImages": typeof helpers_objectImages;
  "helpers/objectPersonalState": typeof helpers_objectPersonalState;
  "helpers/objectReader": typeof helpers_objectReader;
  "helpers/objectRecordPatch": typeof helpers_objectRecordPatch;
  "helpers/objectTaxonomy": typeof helpers_objectTaxonomy;
  "helpers/objectWriter": typeof helpers_objectWriter;
  "helpers/photoCaptures/analysisContext": typeof helpers_photoCaptures_analysisContext;
  "helpers/photoCaptures/analysisPrompt": typeof helpers_photoCaptures_analysisPrompt;
  "helpers/photoCaptures/analyzePhoto": typeof helpers_photoCaptures_analyzePhoto;
  "helpers/photoCaptures/captureObject": typeof helpers_photoCaptures_captureObject;
  "helpers/photoCaptures/openRouter": typeof helpers_photoCaptures_openRouter;
  "helpers/photoCaptures/releaseCaptures": typeof helpers_photoCaptures_releaseCaptures;
  "helpers/photoCaptures/userKeys": typeof helpers_photoCaptures_userKeys;
  "helpers/taxonomyEditor": typeof helpers_taxonomyEditor;
  "helpers/taxonomyFanout": typeof helpers_taxonomyFanout;
  "helpers/taxonomyGuards": typeof helpers_taxonomyGuards;
  "helpers/taxonomyNames": typeof helpers_taxonomyNames;
  http: typeof http;
  images: typeof images;
  imports: typeof imports;
  locations: typeof locations;
  markers: typeof markers;
  migrations: typeof migrations;
  "notion/client": typeof notion_client;
  "notion/config": typeof notion_config;
  "notion/fields": typeof notion_fields;
  "notion/types": typeof notion_types;
  "notion/webhooks": typeof notion_webhooks;
  "notionSync/discrepancyReport": typeof notionSync_discrepancyReport;
  "notionSync/discrepancyReportTypes": typeof notionSync_discrepancyReportTypes;
  "notionSync/identity": typeof notionSync_identity;
  "notionSync/inbound": typeof notionSync_inbound;
  "notionSync/inboundDecision": typeof notionSync_inboundDecision;
  "notionSync/objectWriterAdapter": typeof notionSync_objectWriterAdapter;
  "notionSync/outbound": typeof notionSync_outbound;
  "notionSync/reconcile": typeof notionSync_reconcile;
  "notionSync/snapshot": typeof notionSync_snapshot;
  "notionSync/snapshotExtras": typeof notionSync_snapshotExtras;
  "notionSync/state": typeof notionSync_state;
  "notionSync/types": typeof notionSync_types;
  objectPersonal: typeof objectPersonal;
  objects: typeof objects;
  objectsSync: typeof objectsSync;
  openRouterKeys: typeof openRouterKeys;
  pendingReview: typeof pendingReview;
  photoCaptureAnalysis: typeof photoCaptureAnalysis;
  photoCaptures: typeof photoCaptures;
  privateTags: typeof privateTags;
  search: typeof search;
  "search/googlePlaces": typeof search_googlePlaces;
  sharedValidators: typeof sharedValidators;
  storage: typeof storage;
  tags: typeof tags;
  taxonomies: typeof taxonomies;
  taxonomyRewrites: typeof taxonomyRewrites;
  typesense: typeof typesense;
  "typesense/client": typeof typesense_client;
  "typesense/objects": typeof typesense_objects;
  users: typeof users;
  "utils/googleAddress": typeof utils_googleAddress;
  "utils/visitedChunks": typeof utils_visitedChunks;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  migrations: import("@convex-dev/migrations/_generated/component.js").ComponentApi<"migrations">;
  rateLimiter: import("@convex-dev/rate-limiter/_generated/component.js").ComponentApi<"rateLimiter">;
  actionCache: import("@convex-dev/action-cache/_generated/component.js").ComponentApi<"actionCache">;
};
