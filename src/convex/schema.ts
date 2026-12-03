import {defineSchema, defineTable} from 'convex/server';
import {v} from 'convex/values';
import {mapPointCoreFields, mapPointTableFields, objectTableFields} from './sharedValidators';

export default defineSchema({
    categories: defineTable({
        isDeleting: v.optional(v.boolean()),
        deletionReplacementId: v.optional(v.id('categories')),
        name: v.string(),
        markerColor: v.string(),
        markerIcon: v.string(),
    })
        .index('byName', ['name'])
        .index('byDeletionReplacementId', ['deletionReplacementId']),
    counters: defineTable({
        name: v.string(),
        value: v.number(),
    }).index('byName', ['name']),
    images: defineTable({
        originalStorageId: v.id('_storage'),
        previewStorageId: v.optional(v.id('_storage')),
        // Optional for rows created before uploads were attributed. The
        // backfillImageOwners migration fills them in; rows it cannot resolve to
        // a single owner stay unset and locked against preview writes.
        createdById: v.optional(v.id('users')),
    })
        .index('byOriginalStorageId', ['originalStorageId'])
        .index('byPreviewStorageId', ['previewStorageId']),
    geocodeLookupLeases: defineTable({
        latitude: v.number(),
        longitude: v.number(),
        expiresAt: v.number(),
    }).index('byLatitudeAndLongitude', ['latitude', 'longitude']),
    importJobs: defineTable({
        createdById: v.id('users'),
        status: v.union(
            v.literal('running'),
            v.literal('success'),
            v.literal('error'),
            v.literal('cancelled'),
        ),
        totalRows: v.number(),
        processedRows: v.number(),
        successfulRows: v.number(),
        percentage: v.number(),
        startedAt: v.number(),
        finishedAt: v.optional(v.number()),
        globalError: v.optional(v.string()),
        lastBatchSequence: v.optional(v.number()),
        feedback: v.array(
            v.object({
                line: v.number(),
                text: v.string(),
                severity: v.union(v.literal('warning'), v.literal('error')),
            }),
        ),
    }),
    mapPoints: defineTable(mapPointTableFields)
        .index('byLatitudeAndLongitude', ['latitude', 'longitude'])
        .index('byAddressCityCountry', ['address', 'city', 'country']),
    markers: defineTable({
        objectId: v.id('objects'),
        latitude: v.number(),
        longitude: v.number(),
        createdById: v.id('users'),
        categoryId: v.id('categories'),
        tagIds: v.array(v.id('tags')),
        isRemoved: v.boolean(),
        isPublic: v.boolean(),
        isPendingReview: v.boolean(),
    })
        .index('byCreatedByIdAndIsPublic', ['createdById', 'isPublic'])
        .index('byIsPublic', ['isPublic'])
        .index('byObjectId', ['objectId'])
        .index('byCategoryId', ['categoryId']),
    objects: defineTable(objectTableFields)
        .index('byIsPublic', ['isPublic'])
        .index('byMysqlId', ['mysqlId'])
        .index('byCreatedById', ['createdById'])
        .index('byCreatedByIdAndIsPendingReview', ['createdById', 'isPendingReview'])
        .index('byCoverId', ['coverId']),
    // objects.coverId mirrors position 0. Covers from before galleries existed
    // get their row from the backfillObjectGalleries migration.
    objectImages: defineTable({
        objectId: v.id('objects'),
        imageId: v.id('images'),
        position: v.number(),
    })
        .index('byObjectIdAndPosition', ['objectId', 'position'])
        .index('byImageId', ['imageId']),
    objectPrivateTags: defineTable({
        objectId: v.id('objects'),
        privateTagIds: v.array(v.id('privateTags')),
        userId: v.id('users'),
    })
        .index('byObjectIdUserId', ['objectId', 'userId'])
        .index('byUserId', ['userId']),
    // A photo waiting for analysis. Success turns it into an Object pending
    // review and deletes the row; a failed one stays until retried or dismissed.
    photoCaptures: defineTable({
        createdById: v.id('users'),
        imageId: v.id('images'),
        ...mapPointCoreFields,
        status: v.union(v.literal('processing'), v.literal('failed')),
        attempts: v.number(),
        failureReason: v.optional(v.string()),
        // Set when the owner's own key pays for the capture, which then skipped
        // the hourly bucket; the analysis must not fall back to the archive's key.
        billingKeyId: v.optional(v.id('userOpenRouterKeys')),
    })
        .index('byCreatedById', ['createdById'])
        .index('byImageId', ['imageId']),
    // Only internal functions read this table: a key never travels back to a browser.
    userOpenRouterKeys: defineTable({
        userId: v.id('users'),
        apiKey: v.string(),
    }).index('byUserId', ['userId']),
    privateTags: defineTable({
        name: v.string(),
        createdById: v.id('users'),
    })
        .index('byCreatedById', ['createdById'])
        .index('byNameCreatedById', ['name', 'createdById']),
    tags: defineTable({
        name: v.string(),
        isDeleting: v.optional(v.boolean()),
        deletionReplacementId: v.optional(v.id('tags')),
    })
        .index('byName', ['name'])
        .index('byDeletionReplacementId', ['deletionReplacementId']),
    users: defineTable({
        email: v.string(),
        // this is the Clerk ID, stored in the subject JWT field
        externalId: v.string(),
        role: v.string(),
        notionSyncEnabled: v.optional(v.boolean()),
        notionUserId: v.optional(v.string()),
        isDeleted: v.boolean(),
    })
        .index('byExternalIdIsDeleted', ['externalId', 'isDeleted'])
        .index('byNotionSyncEnabled', ['notionSyncEnabled'])
        .index('byNotionUserId', ['notionUserId']),
    objectNotionSync: defineTable({
        objectId: v.id('objects'),
        notionPageId: v.string(),
        lastOutboundHash: v.nullable(v.string()),
        lastInboundEditedTime: v.nullable(v.string()),
        archivedAt: v.nullable(v.number()),
        lastSyncError: v.nullable(v.string()),
        lastSyncedAt: v.nullable(v.number()),
    })
        .index('byObjectId', ['objectId'])
        .index('byNotionPageId', ['notionPageId']),
    userCategoryMarkerStyles: defineTable({
        userId: v.id('users'),
        categoryId: v.id('categories'),
        markerColor: v.string(),
        markerIcon: v.string(),
        isHidden: v.boolean(),
    })
        .index('byUserId', ['userId'])
        .index('byUserIdCategoryId', ['userId', 'categoryId'])
        .index('byCategoryId', ['categoryId']),
    userVisitedChunks: defineTable({
        userId: v.id('users'),
        chunkId: v.string(),
        visitedObjectIds: v.array(v.id('objects')),
    })
        .index('byUserIdAndChunkId', ['userId', 'chunkId'])
        .index('byChunkId', ['chunkId']),
});
