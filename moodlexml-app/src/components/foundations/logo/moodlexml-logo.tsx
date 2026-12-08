import { ProjectConstant } from "@/constants/project.constant";
import { cx } from "@/utils/cx";

type MoodleXmlLogoProps = {
  className?: string;
};

export function MoodleXmlLogo({ className = "size-8" }: MoodleXmlLogoProps) {
  return (
    <span
      aria-hidden="true"
      className={cx("inline-grid shrink-0 place-items-center rounded-xl bg-brand-solid text-lg font-semibold text-primary_on-brand", className)}
    >
      {ProjectConstant.PROJECT_NAME.CAPITALIZED.charAt(0).toLowerCase()}
    </span>
  );
}
