import {redirect} from '@sveltejs/kit';
import {buildLoginUrl} from '#lib/utils/loginRoute.ts';

export const load = ({locals, url}) => {
    if (!locals.auth().userId) {
        redirect(307, buildLoginUrl(url));
    }
};
