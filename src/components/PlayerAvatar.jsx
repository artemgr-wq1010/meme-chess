import { useEffect, useState } from 'react';
import { DEFAULT_AVATAR_COLOR } from '../lib/playerProfile.js';

const SIZE_CLASSES = {
  xs: 'h-7 w-7 text-[11px]',
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-12 w-12 text-base',
  xl: 'h-14 w-14 text-lg',
};

export function getInitials(username) {
  const clean = String(username || '').trim();
  if (!clean) return 'И';
  return clean.slice(0, 1).toUpperCase();
}

export function PlayerAvatar({
  username = '',
  avatarColor = DEFAULT_AVATAR_COLOR,
  avatarUrl = null,
  size = 'md',
  className = '',
}) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [avatarUrl]);

  const sizeClass = SIZE_CLASSES[size] ?? SIZE_CLASSES.md;
  const showImage = Boolean(avatarUrl) && !imgFailed;

  return (
    <span
      style={
        showImage
          ? undefined
          : { backgroundColor: avatarColor || DEFAULT_AVATAR_COLOR }
      }
      className={[
        'font-display relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-extrabold text-white shadow-sm ring-1 ring-black/20 select-none',
        sizeClass,
        className,
      ].join(' ')}
      aria-hidden="true"
    >
      {showImage ? (
        <img
          src={avatarUrl}
          alt=""
          draggable={false}
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        getInitials(username)
      )}
    </span>
  );
}
