/**
 * Fixed name of the video player fake participant.
 *
 * @type {string}
 */
export const VIDEO_PLAYER_PARTICIPANT_NAME = 'Video';

/**
 * Fixed name of the youtube player fake participant.
 *
 * @type {string}
 */
export const YOUTUBE_PLAYER_PARTICIPANT_NAME = 'YouTube';


/**
 * Shared video command.
 *
 * @type {string}
 */
export const SHARED_VIDEO = 'shared-video';

/**
 * Available playback statuses.
 */
export const PLAYBACK_STATUSES = {
    PLAYING: 'playing',
    PAUSED: 'pause',
    STOPPED: 'stop'
};

/**
 * Playback start state.
 */
export const PLAYBACK_START = 'start';

/**
 * Video source types.
 */
export const VIDEO_SOURCE_TYPES = {
    YOUTUBE: 'youtube',
    VIMEO: 'vimeo',
    DAILYMOTION: 'dailymotion',
    TWITCH: 'twitch',

    /**
     * Any other page on the web, shown in an iframe. Each viewer controls their own playback.
     */
    EMBED: 'embed',
    DIRECT: 'direct'
} as const;

/**
 * File extensions a {@code <video>} element can play straight from the URL.
 */
export const DIRECT_MEDIA_EXTENSIONS = /\.(mp4|m4v|webm|ogv|ogg|mov|mkv|mp3|m4a|wav|aac|flac|opus)$/i;

/**
 * The domain for youtube URLs.
 */
export const YOUTUBE_URL_DOMAIN = 'youtube.com';

/**
 * The constant to allow URL domains.
 */
export const ALLOW_ALL_URL_DOMAINS = '*';

/**
 * The default white listed domains for shared video.
 * All domains are allowed so Vimeo, Dailymotion, Twitch and others work out of the box.
 */
export const DEFAULT_ALLOWED_URL_DOMAINS = [ ALLOW_ALL_URL_DOMAINS ];
