const MONTH_SHORT = [
    'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'
];

export interface WeekRange {
    index: number;
    start: Date;
    end: Date;
    label: string;
}

export function getWeeksInMonth(year: number, month: number): WeekRange[] {
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const weeks: WeekRange[] = [];

    let weekIndex = 1;

    for (let start = 1; start <= daysInMonth; start += 7) {
        const end = Math.min(start + 6, daysInMonth);
        weeks.push({
            index: weekIndex,
            start: new Date(year, month, start, 0, 0, 0, 0),
            end: new Date(year, month, end, 23, 59, 59, 999),
            label: `${start}-${end} ${MONTH_SHORT[month]}`,
        });
        weekIndex += 1
    }

    return weeks;
}

export function isIsoDateInRange(isoDate: string, start: Date, end: Date): boolean {
    const t = new Date(isoDate).getTime();
    return t >= start.getTime() && t <= end.getTime();
}