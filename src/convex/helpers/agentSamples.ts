import {MARKER_COLORS} from '../../lib/services/map/markerStyling.data';
import type {Id} from '../_generated/dataModel';
import type {QueryCtx} from '../_generated/server';

export const styles = {
    Вывеска: {markerColor: MARKER_COLORS[1], markerIcon: 'shopping'},
    Мозаика: {markerColor: MARKER_COLORS[6], markerIcon: 'puzzle'},
    Табличка: {markerColor: MARKER_COLORS[4], markerIcon: 'landmark'},
} as const;

export type Sample = {
    alias: string;
    owner: 'alice' | 'bob';
    name: string;
    category: keyof typeof styles;
    tag: string;
    address: string;
    latitude: number;
    longitude: number;
    isPublic: boolean;
    removed?: boolean;
    review?: boolean;
};

export const samples: Sample[] = [
    {
        alias: 'seed-sol',
        owner: 'alice',
        name: 'Relojería Sol',
        category: 'Вывеска',
        tag: 'неон',
        address: 'Puerta del Sol, 8',
        latitude: 40.41712,
        longitude: -3.70345,
        isPublic: true,
    },
    {
        alias: 'seed-plaza',
        owner: 'bob',
        name: 'Azulejos de la Plaza',
        category: 'Мозаика',
        tag: 'керамика',
        address: 'Plaza Mayor, 12',
        latitude: 40.41561,
        longitude: -3.70718,
        isPublic: true,
    },
    {
        alias: 'seed-cine',
        owner: 'alice',
        name: 'Cine Luna',
        category: 'Вывеска',
        tag: 'неон',
        address: 'Calle del Arenal, 9',
        latitude: 40.41759,
        longitude: -3.70668,
        isPublic: true,
        removed: true,
    },
    {
        alias: 'seed-taller',
        owner: 'alice',
        name: 'Taller de radios',
        category: 'Табличка',
        tag: 'латунь',
        address: 'Calle Mayor, 15',
        latitude: 40.41622,
        longitude: -3.70592,
        isPublic: false,
    },
    {
        alias: 'seed-libreria',
        owner: 'bob',
        name: 'Librería del Carmen',
        category: 'Вывеска',
        tag: 'книги',
        address: 'Calle del Carmen, 10',
        latitude: 40.41839,
        longitude: -3.70368,
        isPublic: false,
    },
    {
        alias: 'seed-radio',
        owner: 'bob',
        name: 'Radio Madrid',
        category: 'Табличка',
        tag: 'латунь',
        address: 'Calle de Alcalá, 6',
        latitude: 40.41755,
        longitude: -3.70071,
        isPublic: false,
        review: true,
    },
];

// Convex does not expose the deployment type to functions. Clerk only issues this domain to
// development instances, and production auth cannot work with it configured.
export function requireDevelopmentDeployment() {
    if (!process.env.CLERK_JWT_ISSUER_DOMAIN?.endsWith('.clerk.accounts.dev')) {
        throw new Error('Sample data can only be seeded on a development deployment');
    }
}

export type Owners = Record<Sample['owner'], Id<'users'>>;
export type Target = {sample: Sample; id?: Id<'objects'>};

export async function selectSampleTargets(ctx: QueryCtx, owners: Owners, reset: boolean) {
    const targets: Target[] = [];
    for (const sample of samples) {
        const existing = await ctx.db
            .query('objects')
            .withIndex('byMysqlId', q => q.eq('mysqlId', sample.alias))
            .unique();
        if (existing && !reset) {
            continue;
        }
        if (existing && existing.createdById !== owners[sample.owner]) {
            throw new Error(`Unexpected owner for ${sample.alias}`);
        }
        targets.push({sample, id: existing?._id});
    }
    return targets;
}
