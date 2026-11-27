import React from 'react';
import { connect } from 'react-redux';

import { PLAYBACK_STATUSES, VIDEO_SOURCE_TYPES } from '../../constants';
import { getVideoEmbedUrl } from '../../functions';
import logger from '../../logger';

import AbstractVideoManager, {
    IProps,
    _mapDispatchToProps,
    _mapStateToProps
} from './AbstractVideoManager';

/**
 * Origin of the Vimeo player iframe; messages from anywhere else are ignored.
 */
const VIMEO_ORIGIN = 'https://player.vimeo.com';

/**
 * Player events we subscribe to.
 */
const VIMEO_EVENTS = [ 'play', 'pause', 'ended', 'timeupdate', 'volumechange', 'error' ];

/**
 * Manager for Vimeo videos. Talks to the Vimeo player over its postMessage API (the same
 * protocol the @vimeo/player SDK wraps), so play / pause / seek / mute stay in sync for
 * everyone like they do for YouTube, without pulling in another dependency.
 */
class VimeoVideoManager extends AbstractVideoManager {
    iframeRef: React.RefObject<HTMLIFrameElement>;
    _isReady = false;
    _isPlaying = false;
    _isMuted = false;
    _volume = 1;
    _currentTime = 0;

    /**
     * Initializes a new VimeoVideoManager instance.
     *
     * @param {IProps} props - This component's props.
     * @returns {void}
     */
    constructor(props: IProps) {
        super(props);

        this.iframeRef = React.createRef();
        this._onMessage = this._onMessage.bind(this);
    }

    /**
     * Starts listening to the player before it loads so the 'ready' message is not missed.
     *
     * @inheritdoc
     */
    override componentDidMount() {
        window.addEventListener('message', this._onMessage);
        super.componentDidMount();
    }

    /**
     * Sends a command to the Vimeo player.
     *
     * @param {string} method - The player method.
     * @param {any} value - The method argument, if any.
     * @returns {void}
     */
    _post(method: string, value?: unknown) {
        const target = this.iframeRef.current?.contentWindow;

        if (!target || !this._isReady) {
            return;
        }

        target.postMessage(JSON.stringify(value === undefined ? { method } : { method, value }), VIMEO_ORIGIN);
    }

    /**
     * Handles messages coming from the Vimeo player.
     *
     * @param {MessageEvent} event - The message.
     * @returns {void}
     */
    _onMessage(event: MessageEvent) {
        if (event.origin !== VIMEO_ORIGIN || event.source !== this.iframeRef.current?.contentWindow) {
            return;
        }

        let message: { data?: any; event?: string; };

        try {
            message = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
        } catch (_) {
            return;
        }

        const data = message?.data ?? {};

        switch (message?.event) {
        case 'ready':
            this._onReady();
            break;
        case 'play':
            this._isPlaying = true;
            this.onPlay();
            break;
        case 'pause':
        case 'ended':
            this._isPlaying = false;
            this.onPause();
            break;
        case 'timeupdate':
            if (typeof data.seconds === 'number') {
                this._currentTime = data.seconds;
            }
            if (this.props._isOwner) {
                this.throttledFireUpdateSharedVideoEvent();
            }
            break;
        case 'volumechange':
            if (typeof data.volume === 'number') {
                this._volume = data.volume;
            }
            this._isMuted = typeof data.muted === 'boolean' ? data.muted : this._volume === 0;
            this.onVolumeChange();
            break;
        case 'error':
            // Autoplay refusals and the like arrive here too; they are not a reason to stop
            // the share for everyone.
            logger.warn('Vimeo player error', data);
            break;
        }
    }

    /**
     * Subscribes to player events and catches up with the shared state.
     *
     * @returns {void}
     */
    _onReady() {
        if (this._isReady) {
            return;
        }

        this._isReady = true;
        VIMEO_EVENTS.forEach(name => this._post('addEventListener', name));

        const time = Number(this.props._time);

        if (time > 0) {
            this.seek(time);
        }

        if (this.props._status === PLAYBACK_STATUSES.PAUSED) {
            this.pause();
        } else {
            this.play();
        }

        if (!this.props._isOwner && this.props._muted) {
            this.mute();
        }
    }

    /**
     * Indicates the playback state of the video.
     *
     * @returns {string}
     */
    override getPlaybackStatus() {
        if (!this._isReady) {
            return;
        }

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
     * Retrieves current volume (0-1 on Vimeo, matching what the volume checks need: > 0).
     *
     * @returns {number}
     */
    override getVolume() {
        return this._isMuted ? 0 : this._volume;
    }

    /**
     * Retrieves current time. NaN until the player is ready, so nothing seeks against a
     * position the player has not reported yet.
     *
     * @returns {number}
     */
    override getTime() {
        return this._isReady ? this._currentTime : NaN;
    }

    /**
     * Seeks video to provided time.
     *
     * @param {number} time - The time to seek to.
     * @returns {void}
     */
    override seek(time: number) {
        if (!this._isReady) {
            return;
        }

        this._currentTime = time;
        this._post('setCurrentTime', time);
    }

    /**
     * Plays video.
     *
     * @returns {void}
     */
    override play() {
        this._post('play');
    }

    /**
     * Pauses video.
     *
     * @returns {void}
     */
    override pause() {
        this._post('pause');
    }

    /**
     * Mutes video.
     *
     * @returns {void}
     */
    override mute() {
        if (!this._isReady) {
            return;
        }

        this._isMuted = true;
        this._post('setMuted', true);
    }

    /**
     * Unmutes video.
     *
     * @returns {void}
     */
    override unMute() {
        if (!this._isReady) {
            return;
        }

        this._isMuted = false;
        this._post('setMuted', false);
    }

    /**
     * Stops listening to the player.
     *
     * @returns {void}
     */
    override dispose() {
        window.removeEventListener('message', this._onMessage);
        this._isReady = false;
    }

    /**
     * Implements React Component's render.
     *
     * @inheritdoc
     */
    override render() {
        return (
            <iframe
                allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture'
                allowFullScreen = { true }
                frameBorder = '0'
                height = '100%'
                id = 'sharedVideoPlayer'
                ref = { this.iframeRef }
                src = { getVideoEmbedUrl(this.props.videoId, VIDEO_SOURCE_TYPES.VIMEO) }
                title = 'Shared Vimeo Video'
                width = '100%' />
        );
    }
}

export default connect(_mapStateToProps, _mapDispatchToProps)(VimeoVideoManager);
