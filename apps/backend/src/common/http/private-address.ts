import { BlockList, isIPv6 } from "node:net";

const privateRanges = new BlockList();
privateRanges.addSubnet("127.0.0.0", 8);
privateRanges.addSubnet("10.0.0.0", 8);
privateRanges.addSubnet("172.16.0.0", 12);
privateRanges.addSubnet("192.168.0.0", 16);
privateRanges.addSubnet("169.254.0.0", 16);
privateRanges.addAddress("::1", "ipv6");
privateRanges.addSubnet("fc00::", 7, "ipv6");
privateRanges.addSubnet("fe80::", 10, "ipv6");

export function isPrivateAddress(address = ""): boolean {
  const plain = address.replace(/^::ffff:(?=\d+\.)/i, "");
  return privateRanges.check(plain, isIPv6(plain) ? "ipv6" : "ipv4");
}
