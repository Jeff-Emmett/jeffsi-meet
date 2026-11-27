import React, { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';

import { IReduxState } from '../../../app/types';
import { canForceStopSharedVideo, forceStopSharedVideo } from '../../actions';
import { VIDEO_SOURCE_TYPES } from '../../constants';
import { getVideoSourceType, isVideoPlaying } from '../../functions';

import SharedVideoPlayer, { isSharedVideoOnStage } from './SharedVideoPlayer';
import StopSharedMediaButton from './StopSharedMediaButton';

interface IProps {

    /**
     * The participant ID (video URL or YouTube ID).
     */
    participantId: string;
}

/**
 * Stops clicks and keys inside the player (or the link) from reaching the tile's pin handler,
 * which would bounce the video between tile and stage and remount the player.
 *
 * @param {React.SyntheticEvent} e - The event.
 * @returns {void}
 */
function stopPropagation(e: React.SyntheticEvent) {
    e.stopPropagation();
}

/**
 * Component that renders a shared video tile in the filmstrip.
 *
 * The tile holds the one and only player while the video is not on the stage. Once the video
 * is on the stage the stage owns the player and the tile shows a placeholder: rendering a
 * second player here is what made the audio play twice.
 *
 * @param {IProps} props - The component props.
 * @returns {React.ReactElement | null}
 */
const SharedVideoTile: React.FC<IProps> = ({ participantId }) => {
    const dispatch = useDispatch();
    const { t } = useTranslation();
    const { videoUrl } = useSelector((state: IReduxState) => state['features/shared-video']);
    const isShared = useSelector(isVideoPlaying);
    const onStage = useSelector(isSharedVideoOnStage);
    const canStop = useSelector(canForceStopSharedVideo);

    const onStop = useCallback(() => {
        dispatch(forceStopSharedVideo());
    }, [ dispatch ]);

    if (!isShared || !videoUrl || participantId !== videoUrl) {
        return null;
    }

    const isGenericEmbed = getVideoSourceType(videoUrl) === VIDEO_SOURCE_TYPES.EMBED;

    return (
        <div className = 'shared-video-tile'>
            <div
                className = 'shared-video-player-wrapper'
                onClick = { onStage ? undefined : stopPropagation }
                onKeyDown = { onStage ? undefined : stopPropagation }>
                {onStage
                    ? <div className = 'shared-video-on-stage'>{t('sharedVideo.onStage')}</div>
                    : <SharedVideoPlayer videoUrl = { videoUrl } />}
            </div>
            <div className = 'shared-video-controls-overlay'>
                <div className = 'shared-video-title'>
                    {isGenericEmbed ? (

                        // Some sites refuse to be embedded; give people a way out.
                        <a
                            href = { videoUrl }
                            onClick = { stopPropagation }
                            rel = 'noopener noreferrer'
                            target = '_blank'>
                            {`${t('sharedVideo.title')} ↗`}
                        </a>
                    ) : t('sharedVideo.title')}
                </div>
            </div>
            {canStop && (
                <StopSharedMediaButton
                    label = { t('toolbar.stopSharedVideo') }
                    onStop = { onStop } />
            )}
        </div>
    );
};

export default SharedVideoTile;
