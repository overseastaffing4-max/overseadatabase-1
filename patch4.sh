sed -i 's/import { Agent } from/import { Agent } from "..\/..\/services\/agentService";\nimport { DayAttendance } from "..\/..\/types\/attendance";\n\/\/ /g' src/components/ui/AttendanceRow.tsx
sed -i 's/interface PointageData {/interface PointageData { /g' src/components/ui/AttendanceRow.tsx # Just to not break it? Wait I'll rewrite the interface.
