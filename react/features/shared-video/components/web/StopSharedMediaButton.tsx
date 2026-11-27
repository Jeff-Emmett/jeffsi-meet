import React, { useCallback } from 'react';

import Icon from '../../../base/icons/components/Icon';
import { IconCloseLarge } from '../../../base/icons/svg';

interface IProps {

    /**
     * Accessible label / tooltip, e.g. "Stop video".
     */
    label: string;

    /**
     * Called when the X is clicked.
     */
    onStop: () => void;
}

/**
 * The X in the top right corner of a shared video / shared music tile. Clicking it takes the
 * shared media down for everyone. Only rendered for the person sharing it and for moderators.
 *
 * @param {IProps} props - The component props.
 * @returns {React.ReactElement}
 */
const StopSharedMediaButton = ({ label, onStop }: IProps) => {
    const onClick = useCallback((e: React.MouseEvent) => {
        // The tile underneath pins on click; don't let the X do that too.
        e.stopPropagation();
        e.preventDefault();
        onStop();
    }, [ onStop ]);

    const onKeyDown = useCallback((e: React.KeyboardEvent) => {
        // Keep Enter/Space from reaching the tile's pin handler.
        e.stopPropagation();
    }, []);

    return (
        <button
            aria-label = { label }
            className = 'shared-media-stop-button'
            onClick = { onClick }
            onKeyDown = { onKeyDown }
            title = { label }
            type = 'button'>
            <Icon
                size = { 18 }
                src = { IconCloseLarge } />
        </button>
    );
};

export default StopSharedMediaButton;
