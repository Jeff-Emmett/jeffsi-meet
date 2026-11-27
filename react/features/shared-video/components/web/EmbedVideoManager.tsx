import React from 'react';
import { connect } from 'react-redux';

import { PLAYBACK_STATUSES, VIDEO_SOURCE_TYPES } from '../../constants';
import { getVideoEmbedUrl, getVideoSourceType } from '../../functions';

import AbstractVideoManager, {
    IProps,
    _mapDispatchToProps,
    _mapStateToProps
} from './AbstractVideoManager';

/**
 * Sandbox flags for embedded pages: scripts and popups so players work, no top navigation
 * (a pasted page must not be able to send the meeting tab elsewhere), and no same-origin
 * access when the page shares our origin.
 *
 * @param {string} url - The embed URL.
 * @returns {string}
 */
function getEmbedSandbox(url: string) {
    let sameOrigin = true;

    try {
        sameOrigin = new URL(url).origin === window.location.origin;
    } catch (_) {
        // unparsable: treat as same-origin, i.e. the stricter sandbox
    }

    return [
        'allow-scripts',
        'allow-presentation',
        'allow-popups',
        ...sameOrigin ? [] : [ 'allow-same-origin' ]
    ].join(' ');
}

/**
 * Manager for embedded players without a sync API we drive (Dailymotion, Twitch, and any other
 * page on the web). The page is shown in an iframe and each viewer controls their own playback.
 */
class EmbedVideoManager extends AbstractVideoManager {
    iframeRef: React.RefObject<HTMLIFrameElement>;
    _isPlaying: boolean;
    _isMuted: boolean;
    _currentTime: number;

    /**
     * Initializes a new EmbedVideoManager instance.
     *
     * @param {Object} props - This component's props.
     * @returns {void}
     */
    constructor(props: IProps) {
        super(props);

        this.iframeRef = React.createRef();
        this._isPlaying = true;
        this._isMuted = false;
        this._currentTime = 0;
    }

    /**
     * Indicates the playback state of the video.
     *
     * @returns {string}
     */
    override getPlaybackStatus() {
        return this._isPlaying ? PLAYBACK_STATUSES.PLAYING : PLAYBACK_STATUSES.PAUSED;
    }

    /**
     * Indicates whether the video is muted.
     *
     * @returns {boolean}
     */
    override isMuted() {
        return this._isMuted;
    }

    /**
     * Retrieves current volume.
     *
     * @returns {number}
     */
    override getVolume() {
        return this._isMuted ? 0 : 1;
    }

    /**
     * Retrieves current time.
     *
     * @returns {number}
     */
    override getTime() {
        return this._currentTime;
    }

    /**
     * Seeks video to provided time.
     *
     * @param {number} time - The time to seek to.
     * @returns {void}
     */
    override seek(time: number) {
        this._currentTime = time;
    }

    /**
     * Plays video.
     *
     * @returns {void}
     */
    override play() {
        this._isPlaying = true;
    }

    /**
     * Pauses video.
     *
     * @returns {void}
     */
    override pause() {
        this._isPlaying = false;
    }

    /**
     * Mutes video.
     *
     * @returns {void}
     */
    override mute() {
        this._isMuted = true;
    }

    /**
     * Unmutes video.
     *
     * @returns {void}
     */
    override unMute() {
        this._isMuted = false;
    }

    /**
     * Implements React Component's render.
     *
     * @inheritdoc
     */
    override render() {
        const { videoId } = this.props;
        const sourceType = getVideoSourceType(videoId);
        const embedUrl = getVideoEmbedUrl(videoId, sourceType);

        const isGeneric = sourceType === VIDEO_SOURCE_TYPES.EMBED;

        return (
            <div className = 'shared-video-embed'>
                <iframe
                    allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture'
                    allowFullScreen = { true }
                    frameBorder = '0'
                    height = '100%'
                    id = 'sharedVideoPlayer'
                    ref = { this.iframeRef }
                    referrerPolicy = { isGeneric ? 'no-referrer' : undefined }
                    sandbox = { getEmbedSandbox(embedUrl) }
                    src = { embedUrl }
                    title = 'Shared Video Player'
                    width = '100%' />
            </div>
        );
    }
}

export default connect(_mapStateToProps, _mapDispatchToProps)(EmbedVideoManager);
