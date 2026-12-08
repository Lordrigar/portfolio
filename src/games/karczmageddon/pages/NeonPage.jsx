import { Link } from 'react-router-dom';
export const portraitUrl = (id) => `/games/karczmageddon/portraits/${id}.png`;
export function GameNav({ current }) {
  const links = [
    ['about', 'About the game', '/about/'],
    ['characters', 'Characters', '/characters/'],
    ['models', 'Model lab', '/model-preview/'],
    ['play', 'Play', '/'],
  ];
  return (
    <header className="neon-page-nav">
      <Link to="/games/">Portfolio / Games</Link>
      <nav aria-label="Karczmageddon">
        {links.map(([id, label, path]) => (
          <Link
            key={id}
            to={`/games/karczmageddon${path}`}
            aria-current={current === id ? 'page' : undefined}
          >
            {label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
export function GameFooter() {
  return (
    <footer className="neon-page-footer">
      <span>KARCZMAGEDDON · BROWSER ARENA</span>
      <Link to="/games/karczmageddon/">Enter the arena</Link>
    </footer>
  );
}
