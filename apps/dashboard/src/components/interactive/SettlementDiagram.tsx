/** Exploded view of a conditional payment. No transaction data is implied. */
export function SettlementDiagram() {
  return (
    <svg
      className="settlement"
      viewBox="40 0 545 460"
      role="img"
      aria-label="Three layers of an agent payment. A spending policy, locked funds and approval."
    >
      <defs>
        <pattern id="engraving" width="4" height="4" patternUnits="userSpaceOnUse">
          <path d="M0 0V4" stroke="#16493d" strokeWidth="1.7" />
        </pattern>
        <pattern id="stipple" width="5" height="5" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r=".9" fill="#276f60" />
        </pattern>
        <path
          id="plane"
          d="M-172 -6 -12 -88 Q0 -94 12 -88 L172 -6 Q184 0 172 6 L12 88 Q0 94 -12 88 L-172 6 Q-184 0 -172 -6Z"
        />
      </defs>
      <g transform="translate(264 216)" fill="none" stroke="#153d35" strokeWidth="1.6">
        <use href="#plane" y="123" x="13" fill="url(#stipple)" stroke="none" />
        {[-168, 0, 168].map((x) => (
          <path key={x} d={`M${x} -165V168`} strokeDasharray="3 6" strokeWidth=".9" />
        ))}
        {[98, 0, -98].map((y, i) => (
          <g key={y} transform={`translate(0 ${y})`}>
            <use href="#plane" y="15" fill="#153d35" />
            <use href="#plane" y="11" fill="#e5f0e7" />
            <use href="#plane" y="11" fill="url(#engraving)" />
            <use href="#plane" fill={['#e4ebe4', '#9ae0c8', '#fbfcf6'][i]} />
            <use href="#plane" transform="scale(.9)" strokeWidth="1" />
            {[-1, 1].map((s) => (
              <ellipse key={s} cx={s * 140} cy="0" rx="5" ry="2.6" fill="#153d35" />
            ))}
            <g transform="matrix(.93 -.48 .93 .48 0 0)">
              <circle r="49" fill={i === 2 ? '#14483d' : 'url(#stipple)'} />
              <circle
                r="42"
                stroke={i === 2 ? '#a9f8d9' : '#153d35'}
                fill={i === 2 ? '#14483d' : '#fbfcf6'}
              />
              {i === 2 && (
                <path
                  d="M-20 -11 -18 13 26 11"
                  stroke="#b3ffde"
                  strokeWidth="8"
                  strokeLinecap="round"
                />
              )}
            </g>
          </g>
        ))}
        <g fill="#fffdf6">
          <path d="M-170 101V-93M170 101V-93M0 190V-5" strokeDasharray="3 5" strokeWidth="1" />
          {[-98, 0, 98].map((y) => (
            <circle key={y} cy={y + 91} r="4" />
          ))}
        </g>
      </g>
      {['Approval', 'Escrow', 'Policy'].map((label, i) => (
        <g key={label} transform={`translate(380 ${86 + i * 98})`}>
          <path d="M0 0 79 -23H188" fill="none" stroke="#386456" />
          <circle r="3.6" fill="#153d35" />
          <text x="89" y="-31" fontSize="17" fontWeight="600" fill="#153d35">
            {label}
          </text>
        </g>
      ))}
    </svg>
  );
}
