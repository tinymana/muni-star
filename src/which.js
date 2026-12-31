// which dog has been out there all winter. Decided once, and he is the same dog all the way through
export const Which = {
  whichDog() {
    return this.d.pup || ((this.d.pup = 1 + Math.floor(Math.random() * 1e6)), this.save(), this.d.pup);
  },
};
