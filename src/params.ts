import {defineParams} from '@sveltejs/kit/params';

const ULID_REGEX = /^[0-9A-HJKMNP-TV-Z]{26}$/i;

export const params = defineParams({
    ulid: param => (ULID_REGEX.test(param) ? param : undefined),
});
