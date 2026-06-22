export const getImage = (url: string) => {
  return url?.startsWith("/")
    ? `${process.env.NEXT_PUBLIC_API_URL}${url}`
    : `${process.env.NEXT_PUBLIC_API_URL}/${url}`;
};
