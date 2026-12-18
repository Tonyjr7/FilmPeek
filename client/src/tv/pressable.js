// Props that make a clickable <div> reachable and usable with a remote or keyboard
export default function pressable(onPress, label) {
  return {
    role: 'button',
    tabIndex: 0,
    'aria-label': label,
    onClick: onPress,
    onKeyDown: (e) => {
      if (
        e.target === e.currentTarget &&
        (e.key === 'Enter' || e.key === ' ')
      ) {
        e.preventDefault();
        onPress(e);
      }
    },
  };
}
