import BrandImage from "@/assets/achan-amber.webp";

const Brand = ({
  width = 220,
  className = "",
}) => {
  return (
    <img
      src={BrandImage}
      alt="Achan - Học tiếng Lào"
      className={className}
      width={width}
      height={Math.round((width * 224) / 933)}
    />
  );
};

export default Brand;
