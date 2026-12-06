function Icon({ children, ...props }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      {children}
    </svg>
  )
}

export const BagIcon = (props) => <Icon {...props}><path d="M5 8h14l1 13H4L5 8Z" /><path d="M9 9V6a3 3 0 0 1 6 0v3" /></Icon>
export const SearchIcon = (props) => <Icon {...props}><circle cx="10.8" cy="10.8" r="6.6" /><path d="m16 16 4.2 4.2" /></Icon>
export const HeartIcon = (props) => <Icon {...props}><path d="M20.4 8.7c0 4.4-8.4 10-8.4 10s-8.4-5.6-8.4-10a4.5 4.5 0 0 1 8.4-2.2 4.5 4.5 0 0 1 8.4 2.2Z" /></Icon>
export const MenuIcon = (props) => <Icon {...props}><path d="M4 7h16M4 12h16M4 17h16" /></Icon>
export const CloseIcon = (props) => <Icon {...props}><path d="m6 6 12 12M18 6 6 18" /></Icon>
export const ArrowIcon = (props) => <Icon {...props}><path d="M5 12h14M13 5l7 7-7 7" /></Icon>
export const PlusIcon = (props) => <Icon {...props}><path d="M12 5v14M5 12h14" /></Icon>
export const MinusIcon = (props) => <Icon {...props}><path d="M5 12h14" /></Icon>
export const TrashIcon = (props) => <Icon {...props}><path d="M4 7h16M10 11v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3" /></Icon>
