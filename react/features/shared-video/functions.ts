import { IStateful } from '../base/app/types';
import { IJitsiConference } from '../base/conference/reducer';
import { getFakeParticipants } from '../base/participants/functions';
import { toState } from '../base/redux/functions';

import {
    ALLOW_ALL_URL_DOMAINS,
    DIRECT_MEDIA_EXTENSIONS,
    PLAYBACK_START,
    PLAYBACK_STATUSES,
    SHARED_VIDEO,
    VIDEO_PLAYER_PARTICIPANT_NAME,
    VIDEO_SOURCE_TYPES,
    YOUTUBE_PLAYER_PARTICIPANT_NAME,
    YOUTUBE_URL_DOMAIN
} from './constants';

/**
 * Validates the entered video url.
 *
 * It returns a boolean to reflect whether the url matches the youtube regex.
 *
 * @param {string} url - The entered video link.
 * @returns {string} The youtube video id if matched.
 */
function getYoutubeId(url: string) {
    if (!url) {
        return null;
    }

    const p = /^(?:https?:\/\/)?(?:www\.)?(?:youtu\.be\/|(?:m\.|music\.)?youtube(?:-nocookie)?\.com\/(?:embed\/|v\/|shorts\/|live\/|watch\?v=|watch\?.+&v=))((\w|-){11})(?:\S+)?$/;// eslint-disable-line max-len
    const result = url.match(p);

    return result ? result[1] : null;
}

/**
 * Checks if the status is one that is actually sharing the video - playing, pause or start.
 *
 * @param {string} status - The shared video status.
 * @returns {boolean}
 */
export function isSharingStatus(status: string) {
    return [ PLAYBACK_STATUSES.PLAYING, PLAYBACK_STATUSES.PAUSED, PLAYBACK_START ].includes(status);
}


/**
 * Returns true if there is a video being shared in the meeting.
 *
 * @param {Object | Function} stateful - The Redux state or a function that gets resolved to the Redux state.
 * @returns {boolean}
 */
export function isVideoPlaying(stateful: IStateful): boolean {
    let videoPlaying = false;

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    for (const [ id, p ] of getFakeParticipants(stateful)) {
        if (p.name === VIDEO_PLAYER_PARTICIPANT_NAME || p.name === YOUTUBE_PLAYER_PARTICIPANT_NAME) {
            videoPlaying = true;
            break;
        }
    }

    return videoPlaying;
}

/**
 * Extracts a Youtube id or URL from the user input.
 *
 * @param {string} input - The user input.
 * @returns {string|undefined}
 */
export function extractYoutubeIdOrURL(input: string) {
    if (!input) {
        return;
    }

    const trimmedLink = input.trim();

    if (!trimmedLink) {
        return;
    }

    const youtubeId = getYoutubeId(trimmedLink);

    if (youtubeId) {
        return youtubeId;
    }

    // Check if the URL is valid, native may crash otherwise.
    try {
        // eslint-disable-next-line no-new
        new URL(trimmedLink);
    } catch (_) {
        return;
    }

    return trimmedLink;
}

/**
 * Returns true if shared video functionality is enabled and false otherwise.
 *
 * @param {IStateful} stateful - - The redux store or {@code getState} function.
 * @returns {boolean}
 */
export function isSharedVideoEnabled(stateful: IStateful) {
    const state = toState(stateful);

    const { disableThirdPartyRequests = false } = state['features/base/config'];

    return !disableThirdPartyRequests;
}

/**
 * Returns true if the passed url is allowed to be used for shared video or not.
 *
 * @param {string} url - The URL.
 * @param {Array<string>} allowedUrlDomains - The allowed url domains.
 * @param {boolean} considerNonURLsAllowedForYoututbe - If true, the invalid URLs will be considered youtube IDs
 * and if youtube is allowed the function will return true.
 * @returns {boolean}
 */
export function isURLAllowedForSharedVideo(url: string,
        allowedUrlDomains: Array<string> = [], considerNonURLsAllowedForYoututbe = false) {
    if (!url) {
        return false;
    }

    try {
        const urlObject = new URL(url);

        if ([ 'http:', 'https:' ].includes(urlObject?.protocol?.toLowerCase())) {
            return allowedUrlDomains.includes(ALLOW_ALL_URL_DOMAINS) || allowedUrlDomains.includes(urlObject?.hostname);
        }
    } catch (_e) { // it should be YouTube id.
        return considerNonURLsAllowedForYoututbe && allowedUrlDomains.includes(YOUTUBE_URL_DOMAIN);
    }

    return false;
}

/**
 * Whether {@code hostname} is {@code domain} or a subdomain of it ("evilvimeo.com" is not vimeo.com).
 *
 * @param {string} hostname - The hostname, lower case.
 * @param {string} domain - The domain.
 * @returns {boolean}
 */
function isHost(hostname: string, domain: string) {
    return hostname === domain || hostname.endsWith(`.${domain}`);
}

/**
 * Determines the video source type from a URL or YouTube ID.
 *
 * @param {string} url - The video URL or YouTube ID.
 * @returns {string} The source type.
 */
export function getVideoSourceType(url: string): string {
    if (!url) {
        return VIDEO_SOURCE_TYPES.DIRECT;
    }

    // If it doesn't look like a URL, it's a YouTube ID
    if (!url.match(/^https?:\/\//)) {
        return VIDEO_SOURCE_TYPES.YOUTUBE;
    }

    try {
        const urlObj = new URL(url);
        const hostname = urlObj.hostname.toLowerCase();

        if (DIRECT_MEDIA_EXTENSIONS.test(urlObj.pathname)) {
            return VIDEO_SOURCE_TYPES.DIRECT;
        }

        if (isHost(hostname, 'youtube.com') || isHost(hostname, 'youtu.be')) {
            return VIDEO_SOURCE_TYPES.YOUTUBE;
        }

        if (isHost(hostname, 'vimeo.com') && getVimeoIds(url)) {
            return VIDEO_SOURCE_TYPES.VIMEO;
        }

        if (isHost(hostname, 'dailymotion.com') || isHost(hostname, 'dai.ly')) {
            return VIDEO_SOURCE_TYPES.DAILYMOTION;
        }

        if (isHost(hostname, 'twitch.tv')) {
            return VIDEO_SOURCE_TYPES.TWITCH;
        }
    } catch (_) {
        return VIDEO_SOURCE_TYPES.DIRECT;
    }

    // Any other page: embed it and let the site's own player do the work.
    return VIDEO_SOURCE_TYPES.EMBED;
}

/**
 * Pulls the numeric id and, for unlisted videos, the privacy hash out of a Vimeo URL.
 * Handles vimeo.com/123, vimeo.com/123/abcdef, vimeo.com/channels/x/123,
 * vimeo.com/groups/x/videos/123 and player.vimeo.com/video/123?h=abcdef.
 *
 * @param {string} url - The Vimeo URL.
 * @returns {Object|undefined} The id and optional hash.
 */
export function getVimeoIds(url: string): { hash?: string; id: string; } | undefined {
    try {
        const { pathname, searchParams } = new URL(url);

        // Showcases (playlists) are not single videos; getGenericEmbedUrl handles them.
        if (/^\/(?:showcase|album)\//.test(pathname)) {
            return;
        }

        const match = pathname.match(/(?:^|\/)(\d{5,})(?:\/([0-9a-f]{6,}))?(?:\/|$)/i);

        if (!match) {
            return;
        }

        return {
            id: match[1],
            hash: match[2] ?? (searchParams.get('h')?.match(/^[0-9a-f]+$/i) ? searchParams.get('h') ?? undefined : undefined)
        };
    } catch (_) {
        return;
    }
}

/**
 * Generates an embed URL for video platforms. Watch-page URLs of the common hosts are
 * rewritten to their embeddable player; anything else is returned as-is.
 *
 * @param {string} url - The original URL.
 * @param {string} sourceType - The source type.
 * @returns {string} The embed URL.
 */
export function getVideoEmbedUrl(url: string, sourceType: string): string {
    switch (sourceType) {
    case VIDEO_SOURCE_TYPES.VIMEO: {
        const ids = getVimeoIds(url);

        if (!ids) {
            return url;
        }

        const hash = ids.hash ? `&h=${ids.hash}` : '';

        return `https://player.vimeo.com/video/${ids.id}?autoplay=1&autopause=0&dnt=1${hash}`;
    }
    case VIDEO_SOURCE_TYPES.DAILYMOTION: {
        const dmMatch = url.match(/(?:dailymotion\.com\/(?:embed\/)?video\/|dai\.ly\/)([a-zA-Z0-9]+)/);

        if (dmMatch) {
            return `https://www.dailymotion.com/embed/video/${dmMatch[1]}?autoplay=1`;
        }

        return url;
    }
    case VIDEO_SOURCE_TYPES.TWITCH: {
        const parent = window.location.hostname;
        const clipMatch = url.match(/(?:clips\.twitch\.tv\/|twitch\.tv\/\w+\/clip\/)([\w-]+)/);
        const videoMatch = url.match(/twitch\.tv\/videos\/(\d+)/);
        const channelMatch = url.match(/twitch\.tv\/([a-zA-Z0-9_]+)\/?(?:\?|$)/);

        if (clipMatch) {
            return `https://clips.twitch.tv/embed?clip=${clipMatch[1]}&parent=${parent}&autoplay=true`;
        }

        if (videoMatch) {
            return `https://player.twitch.tv/?video=v${videoMatch[1]}&parent=${parent}&autoplay=true`;
        }

        if (channelMatch && channelMatch[1] !== 'videos') {
            return `https://player.twitch.tv/?channel=${channelMatch[1]}&parent=${parent}&autoplay=true`;
        }

        return url;
    }
    case VIDEO_SOURCE_TYPES.EMBED:
        return getGenericEmbedUrl(url);
    default:
        return url;
    }
}

/**
 * Rewrites watch-page URLs of other well-known video hosts to their embeddable player.
 *
 * @param {string} url - The original URL.
 * @returns {string}
 */
function getGenericEmbedUrl(url: string): string {
    let urlObj: URL;

    try {
        urlObj = new URL(url);
    } catch (_) {
        return url;
    }

    const host = urlObj.hostname.toLowerCase().replace(/^www\./, '');
    const path = urlObj.pathname;
    let m: RegExpMatchArray | null;

    // Vimeo showcase: vimeo.com/showcase/<id>
    if (isHost(host, 'vimeo.com') && (m = path.match(/^\/(?:showcase|album)\/(\d+)/))) {
        return `https://vimeo.com/showcase/${m[1]}/embed`;
    }

    // Loom: loom.com/share/<id>
    if (isHost(host, 'loom.com') && (m = path.match(/^\/(?:share|embed)\/([0-9a-f]+)/i))) {
        return `https://www.loom.com/embed/${m[1]}?autoplay=1`;
    }

    // Streamable: streamable.com/<id>
    if (host === 'streamable.com' && (m = path.match(/^\/(?:e\/)?(\w+)/))) {
        return `https://streamable.com/e/${m[1]}?autoplay=1`;
    }

    // Google Drive: drive.google.com/file/d/<id>/view
    if (host === 'drive.google.com' && (m = path.match(/^\/file\/d\/([\w-]+)/))) {
        return `https://drive.google.com/file/d/${m[1]}/preview`;
    }

    // Internet Archive: archive.org/details/<id>
    if (host === 'archive.org' && (m = path.match(/^\/(?:details|embed)\/([^/?#]+)/))) {
        return `https://archive.org/embed/${m[1]}?autoplay=1`;
    }

    // TikTok: tiktok.com/@user/video/<id>
    if (isHost(host, 'tiktok.com') && (m = path.match(/\/video\/(\d+)/))) {
        return `https://www.tiktok.com/embed/v2/${m[1]}`;
    }

    // Facebook / fb.watch videos go through Facebook's video plugin.
    if ((isHost(host, 'facebook.com') && /\/(videos|watch|reel)\b/.test(path + urlObj.search))
            || host === 'fb.watch') {
        return `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(url)}&autoplay=1`;
    }

    // Wistia: <account>.wistia.com/medias/<id>
    if (isHost(host, 'wistia.com') && (m = path.match(/\/medias\/(\w+)/))) {
        return `https://fast.wistia.net/embed/iframe/${m[1]}?autoPlay=true`;
    }

    // PeerTube (any instance): /w/<id> or /videos/watch/<id>
    if ((m = path.match(/^\/(?:w|videos\/watch)\/([\w-]+)$/))) {
        return `${urlObj.origin}/videos/embed/${m[1]}?autoplay=1`;
    }

    return url;
}

/**
 * Sends SHARED_VIDEO command.
 *
 * @param {string} id - The id of the video.
 * @param {string} status - The status of the shared video.
 * @param {JitsiConference} conference - The current conference.
 * @param {string} localParticipantId - The id of the local participant.
 * @param {string} time - The seek position of the video.
 * @returns {void}
 */
export function sendShareVideoCommand({ id, status, conference, localParticipantId = '', time, muted, volume }: {
    conference?: IJitsiConference; id: string; localParticipantId?: string; muted?: boolean;
    status: string; time: number; volume?: number;
}) {
    conference?.sendCommandOnce(SHARED_VIDEO, {
        value: id,
        attributes: {
            from: localParticipantId,
            muted,
            state: status,
            time,
            volume
        }
    });
}
