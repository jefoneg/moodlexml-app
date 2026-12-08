export type AlertCardProps = {
  alertConstants: {
    title: string;
    message: string;
    buttonText: string;
  };
  state: "error" | "success" | "info";
};
