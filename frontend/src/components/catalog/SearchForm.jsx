import { useEffect, useId, useState } from 'react';

export default function SearchForm({ value = '', onSubmit, placeholder = 'Search the collection', className = '' }) {
  const id = useId();
  const [text, setText] = useState(value);

  useEffect(() => setText(value), [value]);

  const submit = (event) => {
    event.preventDefault();
    onSubmit(text.trim());
  };

  return (
    <form className={`search-form ${className}`} role="search" onSubmit={submit}>
      <label className="visually-hidden" htmlFor={id}>Search products</label>
      <input id={id} className="input" type="search" maxLength={100} placeholder={placeholder} value={text} onChange={(event) => setText(event.target.value)} />
      <button type="submit" className="search-form__submit">Search</button>
    </form>
  );
}