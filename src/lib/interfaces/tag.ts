import type {Id} from '#convex/_generated/dataModel.js';

export interface Tag {
    id: Id<'tags'>;
    name: string;
    isDeleting?: boolean;
}
