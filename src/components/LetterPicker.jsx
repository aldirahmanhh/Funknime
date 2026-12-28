import './AZList.css';

const LetterPicker = ({ letters, value, onChange }) => (
  <div className="az-letters" role="group" aria-label="Huruf awal">
    {letters.map((l) => (
      <button key={l} type="button" aria-pressed={l === value} aria-label={`Huruf ${l}`} onClick={() => onChange(l)}>{l}</button>
    ))}
  </div>
);

export default LetterPicker;
