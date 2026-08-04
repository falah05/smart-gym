const MONTH_SHORT = [
    'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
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

    let weekStartDay = 1;
    let weekIndex = 1;

    for (let d = 1; d <= daysInMonth; d++) {
        const date = new Date(year, month, d);
        const jsWeekday = date.getDay();
        const isEndOfWeek = jsWeekday === 0;
        const isLastDayOfMonth = d === daysInMonth;

        if (isEndOfWeek || isLastDayOfMonth) {
            weeks.push({
                index: weekIndex,
                start: new Date(year, month, weekStartDay, 0, 0, 0, 0),
                end: new Date(year, month, d, 23, 59, 59, 999),
                label: `${weekStartDay}-${d} ${MONTH_SHORT[month]}`,
            });
            weekStartDay = d + 1;
            weekIndex += 1;
        }
    }

    return weeks;
}

export function isIsoDateInRange(isoDate: string, start: Date, end: Date): boolean {
    const t = new Date(isoDate).getTime();
    return t >= start.getTime() && t <= end.getTime();
}