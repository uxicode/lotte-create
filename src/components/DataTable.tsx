interface Props {
  head: string[];
  /** 각 행의 첫 칸은 행을 구분하는 고유한 값이어야 한다. */
  rows: (string | number)[][];
}

export function DataTable({ head, rows }: Props) {
  return (
    <div className="scroll">
      <table>
        <thead><tr>{head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
        <tbody>
          {rows.map((row) => <tr key={row[0]}>{row.map((cell, i) => <td key={head[i]}>{cell}</td>)}</tr>)}
        </tbody>
      </table>
    </div>
  );
}
