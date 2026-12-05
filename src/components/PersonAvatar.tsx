import { useState } from 'react';
import { getInitials } from '../utils/date';

interface PersonAvatarProps {
  name: string;
  color: string;
  image?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<PersonAvatarProps['size']>, string> = {
  xs: 'h-6 w-6 text-[10px] rounded-[4px]',
  sm: 'h-8 w-8 text-[12px] rounded-[6px]',
  md: 'h-11 w-11 text-[14px] rounded-[6px]',
  lg: 'h-14 w-14 text-[18px] rounded-[8px]',
};

export function PersonAvatar({
  name,
  color,
  image,
  size = 'md',
  className = '',
}: PersonAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (image && !imgFailed) {
    return (
      <img
        src={image}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`shrink-0 border border-ks-border object-cover ${SIZE_CLASSES[size]} ${className}`}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      style={{
        backgroundColor: `${color}22`,
        borderColor: `${color}66`,
        color,
      }}
      className={`flex shrink-0 items-center justify-center border font-semibold tracking-tight ${SIZE_CLASSES[size]} ${className}`}
    >
      {getInitials(name)}
    </div>
  );
}
