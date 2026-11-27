import React from 'react';

import { IReduxState } from '../../../app/types';
import { FakeParticipant } from '../../../base/participants/types';
import { getLargeVideoParticipant } from '../../../large-video/functions';
import { shouldDisplayTileView } from '../../../video-layout/functions.any';
import { VIDEO_SOURCE_TYPES } from '../../constants';
import { getVideoSourceType } from '../../functions';

import EmbedVideoManager from './EmbedVideoManager';
import VideoManager from './VideoManager';
import VimeoVideoManager from './VimeoVideoManager';
import YoutubeVideoManager from './YoutubeVideoManager';

/**
 * Whether the shared video is shown big on the stage. There is exactly one player per client:
 * on the stage when this is true, otherwise inside the filmstrip tile. Two players would mean
 * two audio streams, one of which ignores pause.
 *
 * @param {IReduxState} state - The redux state.
 * @returns {boolean}
 */
export function isSharedVideoOnStage(state: IReduxState) {
    return getLargeVideoParticipant(state)?.fakeParticipant === FakeParticipant.SharedVideo
        && !shouldDisplayTileView(state);
}

interface IProps {

    /**
     * The shared video URL, or a YouTube id.
     */
    videoUrl: string;
}

/**
 * Picks the player for the shared video's source: YouTube and Vimeo are synced through their
 * player APIs, direct media files through the video element, and every other page is embedded
 * (Dailymotion, Twitch, Loom, any site): there each viewer controls their own playback.
 *
 * @param {IProps} props - The component props.
 * @returns {React.ReactElement}
 */
const SharedVideoPlayer = ({ videoUrl }: IProps) => {
    const sourceType = getVideoSourceType(videoUrl);

    switch (sourceType) {
    case VIDEO_SOURCE_TYPES.YOUTUBE:
        return <YoutubeVideoManager videoId = { videoUrl } />;
    case VIDEO_SOURCE_TYPES.VIMEO:
        return <VimeoVideoManager videoId = { videoUrl } />;
    case VIDEO_SOURCE_TYPES.DIRECT:
        return <VideoManager videoId = { videoUrl } />;
    default:
        return <EmbedVideoManager videoId = { videoUrl } />;
    }
};

export default SharedVideoPlayer;
