// Guidance sits behind an info button; tests render its text directly.
const React = require('react');
exports.JigsawInfo = ({ label, children }) => React.createElement('details', null, React.createElement('summary', null, label || 'Guide'), children);
exports.JigsawSections = ({ items }) => items.map(item => React.createElement('div', { key: item.name }, item.content));
